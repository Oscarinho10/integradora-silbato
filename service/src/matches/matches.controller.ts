import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MatchesService } from './matches.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateMatchDto } from './dto/update-match.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/types/auth-user';

@ApiTags('matches')
@ApiBearerAuth()
@Controller('matches')
export class MatchesController {
  constructor(private readonly matchesService: MatchesService) {}

  @Get()
  findAll(
    @CurrentUser() user: AuthUser,
    @Query('tournamentId') tournamentId?: string,
    @Query('date') date?: string,
    @Query('status') status?: string,
  ) {
    return this.matchesService.findAll(user, { tournamentId, date, status });
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.matchesService.findOne(id, user);
  }

  @Patch(':id')
  @Roles('superadmin', 'organizer')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateMatchDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.matchesService.update(id, dto, user);
  }

  @Post(':id/events')
  createEvent(
    @Param('id') id: string,
    @Body() dto: CreateEventDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.matchesService.createEvent(id, dto, user);
  }

  @Delete(':id/events/:eventId')
  @Roles('superadmin', 'organizer')
  deleteEvent(
    @Param('id') id: string,
    @Param('eventId') eventId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.matchesService.deleteEvent(id, eventId, user);
  }

  @Post(':id/finalize')
  finalize(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.matchesService.finalize(id, user);
  }

  @Post(':id/reopen')
  @Roles('superadmin')
  reopen(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.matchesService.reopen(id, user);
  }
}
