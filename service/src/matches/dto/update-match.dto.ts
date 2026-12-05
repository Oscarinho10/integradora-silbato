import { IsDateString, IsOptional, IsUUID } from 'class-validator';

export class UpdateMatchDto {
  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @IsOptional()
  @IsUUID()
  venueId?: string;

  @IsOptional()
  @IsUUID()
  refereeId?: string;

  @IsOptional()
  @IsUUID()
  statusId?: string;
}
