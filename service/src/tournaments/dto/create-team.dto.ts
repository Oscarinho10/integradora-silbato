import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateTeamDto {
  @IsString()
  @MaxLength(100)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  shortName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  color?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  coachName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  contact?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  logoUrl?: string;
}
