import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { UpdateTournamentDto } from './dto/update-tournament.dto';
import { CreateTeamDto } from './dto/create-team.dto';
import { UpdateTeamDto } from './dto/update-team.dto';
import { CreatePlayerDto } from './dto/create-player.dto';
import { UpdatePlayerDto } from './dto/update-player.dto';

type StandingRow = {
  teamId: string;
  team: string;
  shortName: string | null;
  color: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
};

@Injectable()
export class TournamentsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.tournament.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        category: true,
        _count: { select: { teams: true, matches: true } },
      },
    });
  }

  async findOne(id: string) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id },
      include: {
        category: true,
        createdBy: { select: { id: true, name: true } },
        _count: { select: { teams: true, matches: true } },
      },
    });

    if (!tournament) {
      throw new NotFoundException('Torneo no encontrado');
    }

    return tournament;
  }

  async create(dto: CreateTournamentDto, userId: string) {
    const category = await this.prisma.category.findUnique({
      where: { id: dto.categoryId },
    });

    if (!category) {
      throw new BadRequestException('Categoría no encontrada');
    }

    return this.prisma.tournament.create({
      data: {
        name: dto.name,
        season: dto.season,
        categoryId: dto.categoryId,
        startDate: new Date(dto.startDate),
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        format: dto.format ?? 'round_robin',
        createdById: userId,
      },
      include: { category: true },
    });
  }

  async update(id: string, dto: UpdateTournamentDto) {
    await this.findOne(id);

    const data: Prisma.TournamentUncheckedUpdateInput = {};

    if (dto.name !== undefined) data.name = dto.name;
    if (dto.season !== undefined) data.season = dto.season;
    if (dto.categoryId !== undefined) data.categoryId = dto.categoryId;
    if (dto.format !== undefined) data.format = dto.format;
    if (dto.startDate !== undefined) data.startDate = new Date(dto.startDate);
    if (dto.endDate !== undefined) data.endDate = new Date(dto.endDate);
    if (dto.status !== undefined) data.status = dto.status;

    return this.prisma.tournament.update({
      where: { id },
      data,
      include: { category: true },
    });
  }

  findTeams(tournamentId: string) {
    return this.prisma.team.findMany({
      where: { tournamentId, deletedAt: null },
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { players: { where: { deletedAt: null } } } },
      },
    });
  }

  async createTeam(tournamentId: string, dto: CreateTeamDto) {
    await this.findOne(tournamentId);

    try {
      return await this.prisma.team.create({
        data: { tournamentId, ...dto },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Ya existe un equipo con ese nombre');
      }
      throw error;
    }
  }

  async findTeam(id: string) {
    const team = await this.prisma.team.findUnique({
      where: { id },
      include: {
        tournament: true,
        players: {
          where: { deletedAt: null },
          orderBy: [{ jerseyNumber: 'asc' }, { lastName: 'asc' }],
        },
      },
    });

    if (!team || team.deletedAt) {
      throw new NotFoundException('Equipo no encontrado');
    }

    return team;
  }

  async updateTeam(id: string, dto: UpdateTeamDto) {
    await this.findTeam(id);

    const data: Prisma.TeamUncheckedUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.shortName !== undefined) data.shortName = dto.shortName;
    if (dto.color !== undefined) data.color = dto.color;
    if (dto.coachName !== undefined) data.coachName = dto.coachName;
    if (dto.contact !== undefined) data.contact = dto.contact;
    if (dto.logoUrl !== undefined) data.logoUrl = dto.logoUrl;
    if (dto.active !== undefined) data.active = dto.active;

    return this.prisma.team.update({ where: { id }, data });
  }

  async createPlayer(teamId: string, dto: CreatePlayerDto) {
    await this.findTeam(teamId);

    return this.prisma.player.create({
      data: {
        teamId,
        firstName: dto.firstName,
        lastName: dto.lastName,
        birthdate: dto.birthdate ? new Date(dto.birthdate) : null,
        jerseyNumber: dto.jerseyNumber ?? null,
        position: dto.position ?? null,
      },
    });
  }

  async updatePlayer(id: string, dto: UpdatePlayerDto) {
    const player = await this.prisma.player.findUnique({ where: { id } });
    if (!player || player.deletedAt) {
      throw new NotFoundException('Jugador no encontrado');
    }

    const data: Prisma.PlayerUncheckedUpdateInput = {};
    if (dto.firstName !== undefined) data.firstName = dto.firstName;
    if (dto.lastName !== undefined) data.lastName = dto.lastName;
    if (dto.jerseyNumber !== undefined) data.jerseyNumber = dto.jerseyNumber;
    if (dto.position !== undefined) data.position = dto.position;
    if (dto.active !== undefined) data.active = dto.active;
    if (dto.birthdate !== undefined) data.birthdate = new Date(dto.birthdate);

    return this.prisma.player.update({ where: { id }, data });
  }

  async generateFixture(tournamentId: string) {
    const tournament = await this.findOne(tournamentId);
    const teams = await this.prisma.team.findMany({
      where: { tournamentId, deletedAt: null, active: true },
      orderBy: { name: 'asc' },
    });

    if (teams.length < 2) {
      throw new BadRequestException(
        'Se necesitan al menos 2 equipos para generar el fixture',
      );
    }

    const finalizedMatches = await this.prisma.match.count({
      where: {
        tournamentId,
        status: { code: 'finalized' },
      },
    });

    if (finalizedMatches > 0) {
      throw new ConflictException(
        'No se puede regenerar el fixture: ya hay partidos finalizados',
      );
    }

    const scheduledStatus = await this.prisma.matchStatus.findUnique({
      where: { code: 'scheduled' },
    });

    if (!scheduledStatus) {
      throw new InternalServerErrorException(
        'Falta el catálogo de estados de partido',
      );
    }

    const teamIds = teams.map((team) => team.id);
    if (teamIds.length % 2 !== 0) {
      teamIds.push('BYE');
    }

    const rows: Prisma.MatchCreateManyInput[] = [];
    const totalRounds = teamIds.length - 1;
    let rotation = [...teamIds];

    for (let round = 0; round < totalRounds; round += 1) {
      for (let index = 0; index < rotation.length / 2; index += 1) {
        const home = rotation[index];
        const away = rotation[rotation.length - 1 - index];

        if (home === 'BYE' || away === 'BYE') {
          continue;
        }

        const swap = (round + index) % 2 === 1;

        rows.push({
          tournamentId,
          round: round + 1,
          homeTeamId: swap ? away : home,
          awayTeamId: swap ? home : away,
          scheduledAt: this.addDays(tournament.startDate, round * 7),
          statusId: scheduledStatus.id,
        });
      }

      const fixed = rotation[0];
      const rest = rotation.slice(1);
      rest.unshift(rest.pop() as string);
      rotation = [fixed, ...rest];
    }

    await this.prisma.$transaction([
      this.prisma.match.deleteMany({ where: { tournamentId } }),
      this.prisma.match.createMany({ data: rows }),
    ]);

    return this.findMatches(tournamentId);
  }

  findMatches(tournamentId: string) {
    return this.prisma.match.findMany({
      where: { tournamentId },
      orderBy: [{ round: 'asc' }, { scheduledAt: 'asc' }],
      include: {
        homeTeam: true,
        awayTeam: true,
        status: true,
        venue: true,
        referee: { select: { id: true, name: true } },
      },
    });
  }

  async standings(tournamentId: string) {
    await this.findOne(tournamentId);

    const teams = await this.prisma.team.findMany({
      where: { tournamentId, deletedAt: null },
      orderBy: { name: 'asc' },
    });

    const matches = await this.prisma.match.findMany({
      where: {
        tournamentId,
        status: { code: 'finalized' },
      },
    });

    const rows = new Map<string, StandingRow>();

    for (const team of teams) {
      rows.set(team.id, {
        teamId: team.id,
        team: team.name,
        shortName: team.shortName,
        color: team.color,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        goalDifference: 0,
        points: 0,
      });
    }

    for (const match of matches) {
      const home = rows.get(match.homeTeamId);
      const away = rows.get(match.awayTeamId);

      if (!home || !away) {
        continue;
      }

      home.played += 1;
      away.played += 1;
      home.goalsFor += match.homeScore;
      home.goalsAgainst += match.awayScore;
      away.goalsFor += match.awayScore;
      away.goalsAgainst += match.homeScore;

      if (match.homeScore > match.awayScore) {
        home.won += 1;
        home.points += 3;
        away.lost += 1;
      } else if (match.homeScore < match.awayScore) {
        away.won += 1;
        away.points += 3;
        home.lost += 1;
      } else {
        home.drawn += 1;
        away.drawn += 1;
        home.points += 1;
        away.points += 1;
      }
    }

    const table = [...rows.values()];
    for (const row of table) {
      row.goalDifference = row.goalsFor - row.goalsAgainst;
    }

    table.sort(
      (a, b) =>
        b.points - a.points ||
        b.goalDifference - a.goalDifference ||
        b.goalsFor - a.goalsFor ||
        a.team.localeCompare(b.team),
    );

    return table.map((row, index) => ({ position: index + 1, ...row }));
  }

  async stats(tournamentId: string) {
    await this.findOne(tournamentId);

    const events = await this.prisma.matchEvent.findMany({
      where: { match: { tournamentId } },
      include: { player: true, team: true, eventType: true },
    });

    const scorers = new Map<
      string,
      { playerId: string; name: string; team: string; goals: number }
    >();
    const cards = new Map<
      string,
      {
        playerId: string;
        name: string;
        team: string;
        yellow: number;
        red: number;
      }
    >();

    for (const event of events) {
      if (!event.player) {
        continue;
      }

      const name = `${event.player.firstName} ${event.player.lastName}`;

      if (
        event.eventType.code === 'goal' ||
        event.eventType.code === 'penalty'
      ) {
        const current = scorers.get(event.player.id) ?? {
          playerId: event.player.id,
          name,
          team: event.team.name,
          goals: 0,
        };
        current.goals += 1;
        scorers.set(event.player.id, current);
      }

      if (
        event.eventType.code === 'yellow_card' ||
        event.eventType.code === 'red_card'
      ) {
        const current = cards.get(event.player.id) ?? {
          playerId: event.player.id,
          name,
          team: event.team.name,
          yellow: 0,
          red: 0,
        };

        if (event.eventType.code === 'yellow_card') {
          current.yellow += 1;
        } else {
          current.red += 1;
        }

        cards.set(event.player.id, current);
      }
    }

    return {
      topScorers: [...scorers.values()]
        .sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name))
        .slice(0, 10),
      cards: [...cards.values()]
        .sort(
          (a, b) =>
            b.red - a.red ||
            b.yellow - a.yellow ||
            a.name.localeCompare(b.name),
        )
        .slice(0, 10),
    };
  }

  private addDays(date: Date, days: number): Date {
    const copy = new Date(date);
    copy.setDate(copy.getDate() + days);
    return copy;
  }
}
