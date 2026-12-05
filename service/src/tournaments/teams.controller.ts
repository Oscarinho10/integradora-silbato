import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { TournamentsService } from './tournaments.service';
import { CreatePlayerDto } from './dto/create-player.dto';
import { UpdatePlayerDto } from './dto/update-player.dto';
import { UpdateTeamDto } from './dto/update-team.dto';
import { Roles } from '../common/decorators/roles.decorator';

@ApiTags('teams')
@ApiBearerAuth()
@Controller('teams')
export class TeamsController {
  constructor(private readonly tournamentsService: TournamentsService) {}

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.tournamentsService.findTeam(id);
  }

  @Patch(':id')
  @Roles('superadmin', 'organizer')
  update(@Param('id') id: string, @Body() dto: UpdateTeamDto) {
    return this.tournamentsService.updateTeam(id, dto);
  }

  @Post(':id/players')
  @Roles('superadmin', 'organizer')
  createPlayer(@Param('id') id: string, @Body() dto: CreatePlayerDto) {
    return this.tournamentsService.createPlayer(id, dto);
  }
}

@ApiTags('players')
@ApiBearerAuth()
@Controller('players')
export class PlayersController {
  constructor(private readonly tournamentsService: TournamentsService) {}

  @Patch(':id')
  @Roles('superadmin', 'organizer')
  update(@Param('id') id: string, @Body() dto: UpdatePlayerDto) {
    return this.tournamentsService.updatePlayer(id, dto);
  }
}
