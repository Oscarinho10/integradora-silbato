import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SyncService } from './sync.service';
import { SyncPushDto } from '../matches/dto/sync-push.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/types/auth-user';

@ApiTags('sync')
@ApiBearerAuth()
@Controller('sync')
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  @Get('bootstrap')
  bootstrap(@CurrentUser() user: AuthUser) {
    return this.syncService.bootstrap(user);
  }

  @Post('push')
  push(@Body() dto: SyncPushDto, @CurrentUser() user: AuthUser) {
    return this.syncService.push(dto, user);
  }

  @Get('status')
  status() {
    return this.syncService.status();
  }
}
