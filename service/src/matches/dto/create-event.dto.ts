import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateEventDto {
  @IsUUID()
  teamId: string;

  @IsOptional()
  @IsUUID()
  playerId?: string;

  @IsUUID()
  eventTypeId: string;

  @IsInt()
  @Min(0)
  @Max(130)
  minute: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  notes?: string;

  @IsOptional()
  @IsUUID()
  clientUuid?: string;
}
