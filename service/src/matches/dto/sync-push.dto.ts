import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { CreateEventDto } from './create-event.dto';

export class SyncPushDto {
  @IsUUID()
  matchId: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateEventDto)
  events: CreateEventDto[];

  @IsOptional()
  @IsBoolean()
  finalize?: boolean;
}
