import { TournamentsService } from './tournaments.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TournamentsService · standings', () => {
  const teams = [
    {
      id: 'home',
      name: 'Cóndores',
      shortName: 'CON',
      color: '#1d4ed8',
    },
    {
      id: 'away',
      name: 'Zacapu',
      shortName: 'ZAC',
      color: '#dc2626',
    },
  ];

  const matches = [
    {
      id: 'match-1',
      homeTeamId: 'home',
      awayTeamId: 'away',
      homeScore: 2,
      awayScore: 1,
    },
  ];

  const prisma = {
    tournament: {
      findUnique: jest.fn().mockResolvedValue({
        id: 't1',
        name: 'Copa',
        category: { id: 'c1', name: 'Libre' },
        createdBy: { id: 'u1', name: 'Luis' },
        _count: { teams: 2, matches: 1 },
      }),
    },
    team: { findMany: jest.fn().mockResolvedValue(teams) },
    match: { findMany: jest.fn().mockResolvedValue(matches) },
  };

  let service: TournamentsService;

  beforeEach(() => {
    service = new TournamentsService(prisma as unknown as PrismaService);
  });

  it('calcula puntos, goles y diferencia de goles', async () => {
    const table = await service.standings('t1');

    expect(table).toHaveLength(2);
    expect(table[0]).toMatchObject({
      position: 1,
      team: 'Cóndores',
      played: 1,
      won: 1,
      points: 3,
      goalsFor: 2,
      goalsAgainst: 1,
      goalDifference: 1,
    });
    expect(table[1]).toMatchObject({
      position: 2,
      team: 'Zacapu',
      played: 1,
      lost: 1,
      points: 0,
      goalsFor: 1,
      goalsAgainst: 2,
      goalDifference: -1,
    });
  });

  it('desempata por diferencia de goles y luego por goles a favor', async () => {
    prisma.match.findMany.mockResolvedValueOnce([
      ...matches,
      {
        id: 'match-2',
        homeTeamId: 'away',
        awayTeamId: 'home',
        homeScore: 3,
        awayScore: 0,
      },
    ]);

    const table = await service.standings('t1');

    expect(table[0].team).toBe('Zacapu');
    expect(table[0].points).toBe(3);
    expect(table[0].goalDifference).toBe(2);
  });
});
