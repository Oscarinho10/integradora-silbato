import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { TournamentsService } from './tournaments.service';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { UpdateTournamentDto } from './dto/update-tournament.dto';
import { CreateTeamDto } from './dto/create-team.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/types/auth-user';

@ApiTags('tournaments')
@ApiBearerAuth()
@Controller('tournaments')
export class TournamentsController {
  constructor(private readonly tournamentsService: TournamentsService) {}

  @Get()
  findAll() {
    return this.tournamentsService.findAll();
  }

  @Post()
  @Roles('superadmin', 'organizer')
  create(@Body() dto: CreateTournamentDto, @CurrentUser() user: AuthUser) {
    return this.tournamentsService.create(dto, user.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.tournamentsService.findOne(id);
  }

  @Patch(':id')
  @Roles('superadmin', 'organizer')
  update(@Param('id') id: string, @Body() dto: UpdateTournamentDto) {
    return this.tournamentsService.update(id, dto);
  }

  @Get(':id/teams')
  findTeams(@Param('id') id: string) {
    return this.tournamentsService.findTeams(id);
  }

  @Post(':id/teams')
  @Roles('superadmin', 'organizer')
  createTeam(@Param('id') id: string, @Body() dto: CreateTeamDto) {
    return this.tournamentsService.createTeam(id, dto);
  }

  @Post(':id/fixture')
  @Roles('superadmin', 'organizer')
  generateFixture(@Param('id') id: string) {
    return this.tournamentsService.generateFixture(id);
  }

  @Get(':id/matches')
  findMatches(@Param('id') id: string) {
    return this.tournamentsService.findMatches(id);
  }

  @Get(':id/standings')
  standings(@Param('id') id: string) {
    return this.tournamentsService.standings(id);
  }

  @Get(':id/stats')
  stats(@Param('id') id: string) {
    return this.tournamentsService.stats(id);
  }
}
