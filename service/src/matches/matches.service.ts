import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/types/auth-user';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateMatchDto } from './dto/update-match.dto';

type FindMatchesQuery = {
  tournamentId?: string;
  date?: string;
  status?: string;
};

@Injectable()
export class MatchesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(user: AuthUser, query: FindMatchesQuery) {
    const where: Prisma.MatchWhereInput = {};

    if (user.role === 'referee') {
      where.refereeId = user.id;
    }

    if (query.tournamentId) {
      where.tournamentId = query.tournamentId;
    }

    if (query.status) {
      where.status = { code: query.status };
    }

    if (query.date) {
      const start = new Date(`${query.date}T00:00:00.000Z`);
      const end = new Date(`${query.date}T23:59:59.999Z`);
      where.scheduledAt = { gte: start, lte: end };
    }

    return this.prisma.match.findMany({
      where,
      orderBy: { scheduledAt: 'asc' },
      include: {
        tournament: { select: { id: true, name: true, season: true } },
        homeTeam: true,
        awayTeam: true,
        status: true,
        venue: true,
        referee: { select: { id: true, name: true } },
      },
    });
  }

  async findOne(id: string, user: AuthUser) {
    const match = await this.prisma.match.findUnique({
      where: { id },
      include: {
        tournament: { include: { category: true } },
        homeTeam: {
          include: {
            players: {
              where: { deletedAt: null },
              orderBy: [{ jerseyNumber: 'asc' }, { lastName: 'asc' }],
            },
          },
        },
        awayTeam: {
          include: {
            players: {
              where: { deletedAt: null },
              orderBy: [{ jerseyNumber: 'asc' }, { lastName: 'asc' }],
            },
          },
        },
        venue: true,
        status: true,
        referee: { select: { id: true, name: true } },
        events: {
          orderBy: [{ minute: 'asc' }, { createdAt: 'asc' }],
          include: {
            player: true,
            team: true,
            eventType: true,
          },
        },
      },
    });

    if (!match) {
      throw new NotFoundException('Partido no encontrado');
    }

    if (user.role === 'referee' && match.refereeId !== user.id) {
      throw new ForbiddenException('No tienes asignado este partido');
    }

    return match;
  }

  async update(id: string, dto: UpdateMatchDto, user: AuthUser) {
    const match = await this.getMatchEntity(id);
    this.assertCanManage(match.refereeId, user);

    const data: Prisma.MatchUncheckedUpdateInput = {};

    if (dto.scheduledAt !== undefined)
      data.scheduledAt = new Date(dto.scheduledAt);
    if (dto.venueId !== undefined) data.venueId = dto.venueId;
    if (dto.refereeId !== undefined) data.refereeId = dto.refereeId;
    if (dto.statusId !== undefined) data.statusId = dto.statusId;

    await this.prisma.match.update({ where: { id }, data });
    return this.findOne(id, user);
  }

  async createEvent(
    matchId: string,
    dto: CreateEventDto,
    user: AuthUser,
    idempotent = false,
  ) {
    const match = await this.getMatchEntity(matchId);

    if (match.status.code === 'finalized') {
      throw new ConflictException('El partido ya está finalizado');
    }

    this.assertCanManage(match.refereeId, user, true);

    if (![match.homeTeamId, match.awayTeamId].includes(dto.teamId)) {
      throw new BadRequestException('El equipo no participa en este partido');
    }

    const eventType = await this.prisma.eventType.findUnique({
      where: { id: dto.eventTypeId },
    });

    if (!eventType || !eventType.active) {
      throw new BadRequestException('Tipo de evento no válido');
    }

    if (dto.playerId) {
      const player = await this.prisma.player.findUnique({
        where: { id: dto.playerId },
      });

      if (!player || player.deletedAt || player.teamId !== dto.teamId) {
        throw new BadRequestException(
          'El jugador no pertenece al equipo seleccionado',
        );
      }
    }

    const clientUuid = dto.clientUuid ?? randomUUID();
    const existing = await this.prisma.matchEvent.findUnique({
      where: { clientUuid },
    });

    if (existing) {
      if (idempotent) {
        return {
          event: existing,
          duplicate: true,
          match: await this.getMatchScore(matchId),
        };
      }
      throw new ConflictException('El evento ya fue registrado');
    }

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const event = await tx.matchEvent.create({
          data: {
            matchId,
            teamId: dto.teamId,
            playerId: dto.playerId ?? null,
            eventTypeId: dto.eventTypeId,
            minute: dto.minute,
            notes: dto.notes ?? null,
            clientUuid,
            createdById: user.id,
          },
        });

        const score = await this.recomputeScore(
          tx,
          matchId,
          match.homeTeamId,
          match.awayTeamId,
        );

        return { event, match: score };
      });

      return { ...result, duplicate: false };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const duplicate = await this.prisma.matchEvent.findUnique({
          where: { clientUuid },
        });

        if (idempotent && duplicate) {
          return {
            event: duplicate,
            duplicate: true,
            match: await this.getMatchScore(matchId),
          };
        }

        throw new ConflictException('El evento ya fue registrado');
      }

      throw error;
    }
  }

  async finalize(matchId: string, user: AuthUser) {
    const match = await this.getMatchEntity(matchId);
    this.assertCanManage(match.refereeId, user, true);

    if (match.status.code === 'finalized') {
      return this.findOne(matchId, user);
    }

    const finalizedStatus = await this.prisma.matchStatus.findUnique({
      where: { code: 'finalized' },
    });

    if (!finalizedStatus) {
      throw new InternalServerErrorException(
        'Falta el catálogo de estados de partido',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await this.recomputeScore(
        tx,
        matchId,
        match.homeTeamId,
        match.awayTeamId,
      );

      await tx.match.update({
        where: { id: matchId },
        data: {
          statusId: finalizedStatus.id,
          finalizedAt: new Date(),
          version: { increment: 1 },
        },
      });
    });

    return this.findOne(matchId, user);
  }

  async reopen(matchId: string, user: AuthUser) {
    const match = await this.getMatchEntity(matchId);

    const liveStatus = await this.prisma.matchStatus.findUnique({
      where: { code: 'live' },
    });

    if (!liveStatus) {
      throw new InternalServerErrorException(
        'Falta el catálogo de estados de partido',
      );
    }

    await this.prisma.match.update({
      where: { id: matchId },
      data: {
        statusId: liveStatus.id,
        finalizedAt: null,
        version: { increment: 1 },
      },
    });

    return this.findOne(matchId, user);
  }

  async deleteEvent(matchId: string, eventId: string, user: AuthUser) {
    const match = await this.getMatchEntity(matchId);
    this.assertCanManage(match.refereeId, user);

    const event = await this.prisma.matchEvent.findUnique({
      where: { id: eventId },
    });

    if (!event || event.matchId !== matchId) {
      throw new NotFoundException('Evento no encontrado');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.matchEvent.delete({ where: { id: eventId } });
      await this.recomputeScore(
        tx,
        matchId,
        match.homeTeamId,
        match.awayTeamId,
      );
    });

    return this.findOne(matchId, user);
  }

  private async getMatchEntity(id: string) {
    const match = await this.prisma.match.findUnique({
      where: { id },
      include: { status: true },
    });

    if (!match) {
      throw new NotFoundException('Partido no encontrado');
    }

    return match;
  }

  private async getMatchScore(matchId: string) {
    const match = await this.prisma.match.findUnique({
      where: { id: matchId },
      select: {
        id: true,
        homeScore: true,
        awayScore: true,
        version: true,
      },
    });

    if (!match) {
      throw new NotFoundException('Partido no encontrado');
    }

    return match;
  }

  private async recomputeScore(
    tx: Prisma.TransactionClient,
    matchId: string,
    homeTeamId: string,
    awayTeamId: string,
  ) {
    const events = await tx.matchEvent.findMany({
      where: { matchId },
      include: { eventType: true },
    });

    let homeScore = 0;
    let awayScore = 0;

    for (const event of events) {
      if (
        event.eventType.code === 'goal' ||
        event.eventType.code === 'penalty'
      ) {
        if (event.teamId === homeTeamId) {
          homeScore += 1;
        } else if (event.teamId === awayTeamId) {
          awayScore += 1;
        }
      }

      if (event.eventType.code === 'own_goal') {
        if (event.teamId === homeTeamId) {
          awayScore += 1;
        } else if (event.teamId === awayTeamId) {
          homeScore += 1;
        }
      }
    }

    return tx.match.update({
      where: { id: matchId },
      data: {
        homeScore,
        awayScore,
        version: { increment: 1 },
      },
      select: {
        id: true,
        homeScore: true,
        awayScore: true,
        version: true,
      },
    });
  }

  private assertCanManage(
    refereeId: string | null,
    user: AuthUser,
    allowReferee = false,
  ) {
    if (user.role === 'superadmin' || user.role === 'organizer') {
      return;
    }

    if (allowReferee && user.role === 'referee' && refereeId === user.id) {
      return;
    }

    throw new ForbiddenException('No tienes permisos para esta acción');
  }
}
