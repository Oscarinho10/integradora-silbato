import { Module } from '@nestjs/common';
import { MatchesModule } from '../matches/matches.module';
import { SyncController } from './sync.controller';
import { SyncService } from './sync.service';

@Module({
  imports: [MatchesModule],
  controllers: [SyncController],
  providers: [SyncService],
})
export class SyncModule {}
