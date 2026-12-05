import { HttpException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MatchesService } from '../matches/matches.service';
import { AuthUser } from '../common/types/auth-user';
import { SyncPushDto } from '../matches/dto/sync-push.dto';

type PushResult = {
  clientUuid: string | null;
  status: 'applied' | 'duplicate' | 'conflict';
  eventId?: string;
  code?: string;
  message?: string;
};

@Injectable()
export class SyncService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly matchesService: MatchesService,
  ) {}

  async bootstrap(user: AuthUser) {
    const isReferee = user.role === 'referee';

    const tournaments = await this.prisma.tournament.findMany({
      where: isReferee
        ? {
            matches: {
              some: { refereeId: user.id },
            },
          }
        : {},
      include: { category: true },
      orderBy: { createdAt: 'desc' },
    });

    const tournamentIds = tournaments.map((tournament) => tournament.id);

    const [teams, players, matches, eventTypes, matchStatuses, venues] =
      await Promise.all([
        this.prisma.team.findMany({
          where: {
            tournamentId: { in: tournamentIds },
            deletedAt: null,
          },
          orderBy: { name: 'asc' },
        }),
        this.prisma.player.findMany({
          where: {
            team: { tournamentId: { in: tournamentIds } },
            deletedAt: null,
          },
          orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
        }),
        this.prisma.match.findMany({
          where: isReferee ? { refereeId: user.id } : {},
          include: {
            homeTeam: true,
            awayTeam: true,
            status: true,
            tournament: { select: { id: true, name: true, season: true } },
          },
          orderBy: { scheduledAt: 'asc' },
        }),
        this.prisma.eventType.findMany({ where: { active: true } }),
        this.prisma.matchStatus.findMany({ where: { active: true } }),
        this.prisma.venue.findMany({ where: { active: true } }),
      ]);

    return {
      serverTime: new Date().toISOString(),
      tournaments,
      teams,
      players,
      matches,
      eventTypes,
      matchStatuses,
      venues,
    };
  }

  async push(dto: SyncPushDto, user: AuthUser) {
    const results: PushResult[] = [];
    const conflicts: PushResult[] = [];

    for (const event of dto.events) {
      try {
        const result = await this.matchesService.createEvent(
          dto.matchId,
          event,
          user,
          true,
        );

        results.push({
          clientUuid: event.clientUuid ?? null,
          status: result.duplicate ? 'duplicate' : 'applied',
          eventId: result.event.id,
        });
      } catch (error) {
        const status = error instanceof HttpException ? error.getStatus() : 500;
        const response =
          error instanceof HttpException ? error.getResponse() : undefined;
        const code =
          typeof response === 'object' &&
          response !== null &&
          'code' in response
            ? String((response as { code?: string }).code)
            : status === 409
              ? 'CONFLICT'
              : 'INVALID_EVENT';

        conflicts.push({
          clientUuid: event.clientUuid ?? null,
          status: 'conflict',
          code,
          message: error instanceof Error ? error.message : 'Error desconocido',
        });
      }
    }

    let match = await this.matchesService.findOne(dto.matchId, user);

    if (dto.finalize && conflicts.length === 0) {
      match = await this.matchesService.finalize(dto.matchId, user);
    }

    return {
      match,
      results,
      conflicts,
      syncedAt: new Date().toISOString(),
    };
  }

  status() {
    return { serverTime: new Date().toISOString() };
  }
}
