import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';

const prisma = new PrismaClient();

const ROLES = [
  {
    code: 'superadmin',
    name: 'Superadministrador',
    description: 'Control total del sistema y catálogos',
  },
  {
    code: 'organizer',
    name: 'Organizador',
    description: 'Gestiona torneos, equipos, jugadores y calendario',
  },
  {
    code: 'referee',
    name: 'Árbitro',
    description: 'Registra eventos y finaliza partidos desde la cancha',
  },
  {
    code: 'manager',
    name: 'Manager',
    description: 'Consulta información de su equipo y la tabla',
  },
];

const USERS = [
  {
    name: 'Ana Ríos',
    email: 'admin@silbato.mx',
    role: 'superadmin',
  },
  {
    name: 'Luis Ortega',
    email: 'organizador@silbato.mx',
    role: 'organizer',
  },
  {
    name: 'Marco Díaz',
    email: 'arbitro@silbato.mx',
    role: 'referee',
  },
  {
    name: 'Sofía Vega',
    email: 'manager@silbato.mx',
    role: 'manager',
  },
];

const CATEGORIES = [
  { name: 'Primera Fuerza', description: 'Categoría libre varonil' },
  { name: 'Sub 20', description: 'Juvenil varonil' },
  { name: 'Femenil', description: 'Categoría libre femenil' },
];

const VENUES = [
  {
    name: 'Unidad Deportiva Norte',
    address: 'Av. Constituyentes 1200',
    city: 'Morelia',
  },
  { name: 'Campo El Vergel', address: 'Calle Vergel 45', city: 'Morelia' },
  {
    name: 'Deportivo La Huerta',
    address: 'Camino La Huerta 8',
    city: 'Morelia',
  },
];

const EVENT_TYPES = [
  { code: 'goal', name: 'Gol' },
  { code: 'penalty', name: 'Gol de penal' },
  { code: 'own_goal', name: 'Autogol' },
  { code: 'yellow_card', name: 'Tarjeta amarilla' },
  { code: 'red_card', name: 'Tarjeta roja' },
  { code: 'substitution', name: 'Cambio' },
  { code: 'injury', name: 'Lesión' },
];

const MATCH_STATUSES = [
  { code: 'scheduled', name: 'Programado' },
  { code: 'live', name: 'En juego' },
  { code: 'finalized', name: 'Finalizado' },
  { code: 'cancelled', name: 'Cancelado' },
];

const SANCTION_TYPES = [
  { code: 'one_match', name: 'Suspensión 1 partido' },
  { code: 'two_matches', name: 'Suspensión 2 partidos' },
  { code: 'economic', name: 'Sanción económica' },
];

const TEAMS = [
  {
    name: 'Deportivo Cóndores',
    shortName: 'CON',
    color: '#1d4ed8',
    coachName: 'Jorge Peña',
  },
  {
    name: 'Atlético Zacapu',
    shortName: 'ZAC',
    color: '#dc2626',
    coachName: 'Raúl Mora',
  },
  {
    name: 'Club Morelia Sur',
    shortName: 'SUR',
    color: '#16a34a',
    coachName: 'Ivonne Cruz',
  },
  {
    name: 'Titanes FC',
    shortName: 'TIT',
    color: '#9333ea',
    coachName: 'Marco Luna',
  },
  {
    name: 'Real Cuitzeo',
    shortName: 'CUI',
    color: '#ea580c',
    coachName: 'Alan Rivas',
  },
  {
    name: 'Halcones UMSNH',
    shortName: 'HAL',
    color: '#0f766e',
    coachName: 'Diego Solís',
  },
];

const FEM_TEAMS = [
  {
    name: 'Amazonas FC',
    shortName: 'AMA',
    color: '#db2777',
    coachName: 'Karla Méndez',
  },
  {
    name: 'Guerreras UMSNH',
    shortName: 'GUE',
    color: '#0d9488',
    coachName: 'Laura Núñez',
  },
  {
    name: 'Atlético Camelinas',
    shortName: 'CAM',
    color: '#ca8a04',
    coachName: 'Sofía Herrera',
  },
  {
    name: 'Michoacán Femenil',
    shortName: 'MIC',
    color: '#7c3aed',
    coachName: 'Diana Reyes',
  },
];

const FEM_FIRST_NAMES = [
  'Valeria',
  'Camila',
  'Fernanda',
  'Ximena',
  'Regina',
  'Andrea',
  'Daniela',
  'Paola',
];

const FIRST_NAMES = [
  'Miguel',
  'Jesús',
  'Diego',
  'Fernando',
  'Axel',
  'Iván',
  'Hugo',
  'Emiliano',
];
const LAST_NAMES = [
  'Hernández',
  'Ramírez',
  'García',
  'Torres',
  'Mendoza',
  'Castillo',
  'Navarro',
  'Rojas',
];
const POSITIONS = ['Portero', 'Defensa', 'Mediocampista', 'Delantero'];

async function main() {
  console.log('Limpiando datos previos...');
  await prisma.matchEvent.deleteMany();
  await prisma.sanction.deleteMany();
  await prisma.match.deleteMany();
  await prisma.player.deleteMany();
  await prisma.team.deleteMany();
  await prisma.tournament.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.user.deleteMany();
  await prisma.role.deleteMany();
  await prisma.category.deleteMany();
  await prisma.venue.deleteMany();
  await prisma.eventType.deleteMany();
  await prisma.matchStatus.deleteMany();
  await prisma.sanctionType.deleteMany();

  console.log('Roles y usuarios...');
  const roles = new Map<string, string>();
  for (const role of ROLES) {
    const created = await prisma.role.create({ data: role });
    roles.set(role.code, created.id);
  }

  const users = new Map<string, string>();
  for (const user of USERS) {
    const roleEnv = user.role.toUpperCase();
    const seedPassword = process.env[`SEED_${roleEnv}_PASSWORD`];
    if (!seedPassword || seedPassword.length < 12) {
      throw new Error(`Define SEED_${roleEnv}_PASSWORD (mínimo 12 caracteres) para seed.`);
    }
    const created = await prisma.user.create({
      data: {
        name: process.env[`SEED_${roleEnv}_NAME`] || user.name,
        email: process.env[`SEED_${roleEnv}_EMAIL`] || user.email,
        passwordHash: await hash(seedPassword, 10),
        roleId: roles.get(user.role)!,
      },
    });
    users.set(user.role, created.id);
  }

  console.log('Catálogos...');
  await prisma.category.createMany({ data: CATEGORIES });
  await prisma.venue.createMany({ data: VENUES });
  await prisma.eventType.createMany({ data: EVENT_TYPES });
  await prisma.matchStatus.createMany({ data: MATCH_STATUSES });
  await prisma.sanctionType.createMany({ data: SANCTION_TYPES });

  const category = await prisma.category.findFirst({
    where: { name: 'Primera Fuerza' },
  });
  const venue = await prisma.venue.findFirst({
    where: { name: 'Unidad Deportiva Norte' },
  });
  const scheduled = await prisma.matchStatus.findUnique({
    where: { code: 'scheduled' },
  });
  const goal = await prisma.eventType.findUnique({ where: { code: 'goal' } });
  const card = await prisma.eventType.findUnique({
    where: { code: 'yellow_card' },
  });

  const finalized = await prisma.matchStatus.findUnique({
    where: { code: 'finalized' },
  });

  // La temporada arranca dos semanas atrás para que la demo siempre tenga
  // resultados recientes y partidos por jugar, sin importar cuándo se siembre.
  const seasonStart = new Date();
  seasonStart.setDate(seasonStart.getDate() - 13);
  seasonStart.setHours(16, 0, 0, 0);

  console.log('Torneo demo...');
  const tournament = await prisma.tournament.create({
    data: {
      name: 'Copa Morelia 2026',
      season: 'Clausura 2026',
      categoryId: category!.id,
      startDate: seasonStart,
      endDate: new Date(seasonStart.getTime() + 4 * 7 * 24 * 60 * 60 * 1000),
      createdById: users.get('organizer')!,
    },
  });

  const createdTeams = [];
  for (const team of TEAMS) {
    const createdTeam = await prisma.team.create({
      data: { tournamentId: tournament.id, ...team },
    });
    createdTeams.push(createdTeam);

    for (let index = 0; index < 9; index += 1) {
      await prisma.player.create({
        data: {
          teamId: createdTeam.id,
          firstName: FIRST_NAMES[index % FIRST_NAMES.length],
          lastName:
            LAST_NAMES[(index + createdTeams.length) % LAST_NAMES.length],
          jerseyNumber: index + 1,
          position: POSITIONS[index % POSITIONS.length],
        },
      });
    }
  }

  console.log('Calendario round robin...');
  const ids: string[] = createdTeams.map((team) => team.id);
  const rotation = [...ids];
  const totalRounds = rotation.length - 1;

  for (let round = 0; round < totalRounds; round += 1) {
    for (let index = 0; index < rotation.length / 2; index += 1) {
      const home = rotation[index];
      const away = rotation[rotation.length - 1 - index];
      const swap = (round + index) % 2 === 1;

      const scheduledAt = new Date(tournament.startDate);
      scheduledAt.setDate(scheduledAt.getDate() + round * 7);
      scheduledAt.setHours(16 + (index % 3), 0, 0, 0);

      // Las dos primeras jornadas ya se jugaron; el resto queda por jugar.
      const isPlayed = round < 2;
      const homeScore = isPlayed ? (round + index + 1) % 3 : 0;
      const awayScore = isPlayed ? (index + round) % 2 : 0;

      const match = await prisma.match.create({
        data: {
          tournamentId: tournament.id,
          round: round + 1,
          homeTeamId: swap ? away : home,
          awayTeamId: swap ? home : away,
          venueId: venue!.id,
          scheduledAt,
          statusId: isPlayed ? finalized!.id : scheduled!.id,
          refereeId: users.get('referee')!,
          homeScore,
          awayScore,
          finalizedAt: isPlayed
            ? new Date(scheduledAt.getTime() + 105 * 60 * 1000)
            : undefined,
        },
      });

      if (isPlayed) {
        const homePlayers = await prisma.player.findMany({
          where: { teamId: match.homeTeamId },
          take: Math.max(homeScore, 1),
        });
        const awayPlayers = await prisma.player.findMany({
          where: { teamId: match.awayTeamId },
          take: Math.max(awayScore, 1),
        });

        const events = [
          ...Array.from({ length: homeScore }, (_, goalIndex) => ({
            matchId: match.id,
            teamId: match.homeTeamId,
            playerId: homePlayers[goalIndex % homePlayers.length]?.id,
            eventTypeId: goal!.id,
            minute: 11 + goalIndex * 24 + ((round + index) % 5),
            clientUuid: crypto.randomUUID(),
            createdById: users.get('referee')!,
          })),
          ...Array.from({ length: awayScore }, (_, goalIndex) => ({
            matchId: match.id,
            teamId: match.awayTeamId,
            playerId: awayPlayers[goalIndex % awayPlayers.length]?.id,
            eventTypeId: goal!.id,
            minute: 38 + goalIndex * 27 + ((round + index) % 4),
            clientUuid: crypto.randomUUID(),
            createdById: users.get('referee')!,
          })),
        ];

        if (events.length > 0) {
          await prisma.matchEvent.createMany({ data: events });
        }

        if (round === 0 && index === 0) {
          await prisma.matchEvent.create({
            data: {
              matchId: match.id,
              teamId: match.awayTeamId,
              playerId: awayPlayers[0]?.id,
              eventTypeId: card!.id,
              minute: 78,
              clientUuid: crypto.randomUUID(),
              createdById: users.get('referee')!,
            },
          });
        }
      }
    }

    const fixed = rotation[0];
    const rest = rotation.slice(1);
    rest.unshift(rest.pop()!);
    rotation.splice(0, rotation.length, fixed, ...rest);
  }

  console.log('Torneo femenil...');
  const femCategory = await prisma.category.findFirst({
    where: { name: 'Femenil' },
  });
  const femVenue = await prisma.venue.findFirst({
    where: { name: 'Campo El Vergel' },
  });
  const finalizedStatus = await prisma.matchStatus.findUnique({
    where: { code: 'finalized' },
  });

  const femStart = new Date();
  femStart.setDate(femStart.getDate() - 13);
  femStart.setHours(17, 0, 0, 0);

  const femTournament = await prisma.tournament.create({
    data: {
      name: 'Liga Femenil Camelinas',
      season: 'Clausura 2026',
      categoryId: femCategory!.id,
      startDate: femStart,
      endDate: new Date(femStart.getTime() + 2 * 7 * 24 * 60 * 60 * 1000),
      createdById: users.get('organizer')!,
    },
  });

  const femTeams = [];
  for (const team of FEM_TEAMS) {
    const createdTeam = await prisma.team.create({
      data: { tournamentId: femTournament.id, ...team },
    });
    femTeams.push(createdTeam);

    for (let index = 0; index < 8; index += 1) {
      await prisma.player.create({
        data: {
          teamId: createdTeam.id,
          firstName: FEM_FIRST_NAMES[index % FEM_FIRST_NAMES.length],
          lastName: LAST_NAMES[(index + femTeams.length) % LAST_NAMES.length],
          jerseyNumber: index + 1,
          position: POSITIONS[index % POSITIONS.length],
        },
      });
    }
  }

  const femRotation = femTeams.map((team) => team.id);
  for (let round = 0; round < femRotation.length - 1; round += 1) {
    for (let index = 0; index < femRotation.length / 2; index += 1) {
      const home = femRotation[index];
      const away = femRotation[femRotation.length - 1 - index];
      const swap = (round + index) % 2 === 1;
      const homeTeamId = swap ? away : home;
      const awayTeamId = swap ? home : away;

      const scheduledAt = new Date(femTournament.startDate);
      scheduledAt.setDate(scheduledAt.getDate() + round * 7);
      scheduledAt.setHours(17 + index, 0, 0, 0);

      const isFinal = round < 2;
      const homeScore = index === 0 ? 2 : 1;
      const awayScore = 1;

      const match = await prisma.match.create({
        data: {
          tournamentId: femTournament.id,
          round: round + 1,
          homeTeamId,
          awayTeamId,
          venueId: femVenue!.id,
          scheduledAt,
          statusId: isFinal ? finalizedStatus!.id : scheduled!.id,
          refereeId: users.get('referee')!,
          homeScore: isFinal ? homeScore : 0,
          awayScore: isFinal ? awayScore : 0,
          finalizedAt: isFinal
            ? new Date(scheduledAt.getTime() + 105 * 60 * 1000)
            : undefined,
        },
      });

      if (isFinal) {
        const homeScorers = await prisma.player.findMany({
          where: { teamId: homeTeamId },
          take: homeScore,
        });
        const awayScorers = await prisma.player.findMany({
          where: { teamId: awayTeamId },
          take: awayScore,
        });

        const events = [
          ...homeScorers.map((player, goalIndex) => ({
            matchId: match.id,
            teamId: homeTeamId,
            playerId: player.id,
            eventTypeId: goal!.id,
            minute: 18 + goalIndex * 35,
            clientUuid: crypto.randomUUID(),
            createdById: users.get('referee')!,
          })),
          ...awayScorers.map((player, goalIndex) => ({
            matchId: match.id,
            teamId: awayTeamId,
            playerId: player.id,
            eventTypeId: goal!.id,
            minute: 74 + goalIndex * 8,
            clientUuid: crypto.randomUUID(),
            createdById: users.get('referee')!,
          })),
        ];

        await prisma.matchEvent.createMany({ data: events });
      }
    }

    const femFixed = femRotation[0];
    const femRest = femRotation.slice(1);
    femRest.unshift(femRest.pop()!);
    femRotation.splice(0, femRotation.length, femFixed, ...femRest);
  }

  console.log('Listo. Usuarios de demo (contraseñas en SEED_*_PASSWORD):');
  for (const user of USERS) {
    const email = process.env[`SEED_${user.role.toUpperCase()}_EMAIL`] || user.email;
    console.log(`  ${user.role.padEnd(11)} ${email}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
