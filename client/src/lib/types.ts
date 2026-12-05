export type Role = 'superadmin' | 'organizer' | 'referee' | 'manager'

export type AuthUser = {
  id: string
  name: string
  email: string
  role: Role
  permissions: string[]
}

export type Category = {
  id: string
  name: string
  description?: string | null
  active: boolean
}

export type Venue = {
  id: string
  name: string
  address?: string | null
  city?: string | null
  active: boolean
}

export type EventType = {
  id: string
  code: string
  name: string
  active: boolean
}

export type MatchStatus = {
  id: string
  code: string
  name: string
  active: boolean
}

export type SanctionType = {
  id: string
  code: string
  name: string
  active: boolean
}

export type Team = {
  id: string
  tournamentId: string
  name: string
  shortName?: string | null
  color?: string | null
  coachName?: string | null
  contact?: string | null
  logoUrl?: string | null
  active: boolean
  _count?: { players: number }
  players?: Player[]
}

export type Player = {
  id: string
  teamId: string
  firstName: string
  lastName: string
  birthdate?: string | null
  jerseyNumber?: number | null
  position?: string | null
  active: boolean
}

export type Tournament = {
  id: string
  name: string
  season: string
  categoryId: string
  format: string
  startDate: string
  endDate?: string | null
  status: 'active' | 'finished' | 'cancelled'
  createdAt: string
  category: Category
  _count?: { teams: number; matches: number }
}

export type MatchEvent = {
  id: string
  matchId: string
  teamId: string
  playerId?: string | null
  eventTypeId: string
  minute: number
  notes?: string | null
  clientUuid: string
  createdAt: string
  player?: Player | null
  team?: Team
  eventType?: EventType
}

export type Match = {
  id: string
  tournamentId: string
  round: number
  homeTeamId: string
  awayTeamId: string
  venueId?: string | null
  scheduledAt: string
  statusId: string
  homeScore: number
  awayScore: number
  refereeId?: string | null
  finalizedAt?: string | null
  version: number
  tournament?: Pick<Tournament, 'id' | 'name' | 'season'>
  homeTeam: Team
  awayTeam: Team
  status: MatchStatus
  venue?: Venue | null
  referee?: { id: string; name: string } | null
  events?: MatchEvent[]
}

export type StandingRow = {
  position: number
  teamId: string
  team: string
  shortName?: string | null
  color?: string | null
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  goalDifference: number
  points: number
}

export type Stats = {
  topScorers: {
    playerId: string
    name: string
    team: string
    goals: number
  }[]
  cards: {
    playerId: string
    name: string
    team: string
    yellow: number
    red: number
  }[]
}

export type BootstrapPayload = {
  serverTime: string
  tournaments: Tournament[]
  teams: Team[]
  players: Player[]
  matches: Match[]
  eventTypes: EventType[]
  matchStatuses: MatchStatus[]
  venues: Venue[]
}

export type CatalogType =
  | 'categories'
  | 'venues'
  | 'event-types'
  | 'match-statuses'
  | 'sanction-types'

export type PendingEvent = {
  clientUuid: string
  teamId: string
  playerId?: string
  eventTypeId: string
  minute: number
  notes?: string
}
