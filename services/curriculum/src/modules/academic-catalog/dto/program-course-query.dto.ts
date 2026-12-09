import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class ProgramCourseQueryDto {
  @IsOptional()
  @IsUUID()
  educationSystemId?: string;

  @IsOptional()
  @IsUUID()
  academicAuthorityId?: string;

  @IsOptional()
  @IsUUID()
  academicProgramId?: string;

  @IsOptional()
  @IsUUID()
  academicLevelId?: string;

  @IsOptional()
  @IsUUID()
  academicTermId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  page = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}
