import { Module } from '@nestjs/common';
import { TournamentsService } from './tournaments.service';
import { TournamentsController } from './tournaments.controller';
import { PlayersController, TeamsController } from './teams.controller';

@Module({
  controllers: [TournamentsController, TeamsController, PlayersController],
  providers: [TournamentsService],
  exports: [TournamentsService],
})
export class TournamentsModule {}
