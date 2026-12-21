import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';

/** How far back a summary may look. */
export const VISIT_PERIODS = [7, 30, 90] as const;

export class CmsVisitsQueryDto {
  @ApiPropertyOptional({ enum: VISIT_PERIODS, default: 30, description: 'Days, today included' })
  @IsOptional()
  @Type(() => Number)
  @IsIn(VISIT_PERIODS)
  days: (typeof VISIT_PERIODS)[number] = 30;
}

export class CmsVisitDayDto {
  @ApiProperty({ example: '2026-12-20', description: 'The day in Riyadh' }) day: string;
  @ApiProperty() visits: number;
  @ApiProperty({ description: 'Pages seen' }) views: number;
}

export class CmsVisitsDto {
  @ApiProperty({ type: [CmsVisitDayDto], description: 'Every day, oldest first, quiet ones too' })
  days: CmsVisitDayDto[];
  @ApiProperty({ description: 'Visits in these days' }) visits: number;
  @ApiProperty({ description: 'Pages seen in these days' }) views: number;
  @ApiProperty({ description: 'Visits in as many days before them' }) previousVisits: number;
}

export class RecordSiteVisitDto {
  @ApiProperty({ description: 'Whether this is the first page of the visit' })
  @IsBoolean()
  isNew: boolean;
}
