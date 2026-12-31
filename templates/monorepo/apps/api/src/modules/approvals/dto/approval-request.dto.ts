import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { APPROVAL_STATUSES, type ApprovalStatus } from '@rawasi/approvals';
import { SearchPaginationQueryDto } from '@rawasi/nest-common';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { AMOUNT_MAX, ApproverDto } from './approval-type.dto';

export const APPROVAL_SCOPES = ['waiting', 'mine', 'all'] as const;
export const STEP_STATES = ['done', 'current', 'waiting', 'rejected', 'skipped'] as const;
const CIVIL_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class ApprovalRequestsQueryDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({
    enum: APPROVAL_SCOPES,
    default: 'mine',
    description: 'Waiting for me, asked for by me, or everyone’s (`approvals:view-all`)',
  })
  @IsOptional()
  @IsIn(APPROVAL_SCOPES)
  scope: (typeof APPROVAL_SCOPES)[number] = 'mine';

  @ApiPropertyOptional({ enum: APPROVAL_STATUSES })
  @IsOptional()
  @IsIn(APPROVAL_STATUSES)
  status?: ApprovalStatus;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  typeId?: string;
}

export class CreateApprovalRequestDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  typeId: string;

  @ApiProperty({ example: 'طابعة لمكتب المبيعات' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  details?: string | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'Halalas; asked for by some kinds of requests',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(AMOUNT_MAX)
  amount?: number | null;
}

export class DecideApprovalDto {
  @ApiProperty({ enum: ['approve', 'reject'] })
  @IsIn(['approve', 'reject'])
  decision: 'approve' | 'reject';

  @ApiPropertyOptional({ description: 'Why: needed to refuse' })
  @ValidateIf((d: DecideApprovalDto) => d.decision === 'reject' || d.comment !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  comment?: string;
}

export class ApprovalPersonDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

export class ApprovalRequestDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ description: 'What is asked for', example: 'طلب شراء' }) typeName: string;
  @ApiProperty() title: string;
  @ApiProperty({ type: Number, nullable: true, description: 'Halalas' }) amount: number | null;
  @ApiProperty({ enum: APPROVAL_STATUSES }) status: ApprovalStatus;
  @ApiProperty({
    type: ApprovalPersonDto,
    nullable: true,
    description: 'Null: the account is gone',
  })
  requester: ApprovalPersonDto | null;
  @ApiProperty({ type: String, nullable: true, description: 'The step it waits at' })
  stepName: string | null;
  @ApiProperty({ description: 'The step it is at, from 1' }) step: number;
  @ApiProperty() stepsCount: number;
  @ApiProperty({ format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) closedAt: Date | null;
}

export class ApprovalDecisionDto {
  @ApiProperty({ type: ApprovalPersonDto, nullable: true }) by: ApprovalPersonDto | null;
  @ApiProperty({
    type: ApprovalPersonDto,
    nullable: true,
    description: 'Whose place they decided in, while that person was away',
  })
  onBehalfOf: ApprovalPersonDto | null;
  @ApiProperty({ enum: ['approve', 'reject'] }) decision: 'approve' | 'reject';
  @ApiProperty({ type: String, nullable: true }) comment: string | null;
  @ApiProperty({ format: 'date-time' }) at: Date;
}

export class ApprovalRequestStepDto {
  @ApiProperty() name: string;
  @ApiProperty({ enum: STEP_STATES }) state: (typeof STEP_STATES)[number];
  @ApiProperty() required: number;
  @ApiProperty({ type: [ApproverDto] }) approvers: ApproverDto[];
  @ApiProperty({ type: [ApprovalDecisionDto] }) decisions: ApprovalDecisionDto[];
}

export class ApprovalRequestDetailDto extends ApprovalRequestDto {
  @ApiProperty({ type: String, nullable: true }) details: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The page of the record it is about, for one the app asked for itself',
  })
  page: string | null;
  @ApiProperty({ type: [ApprovalRequestStepDto] }) steps: ApprovalRequestStepDto[];
  @ApiProperty({ description: 'Whether it waits for me' }) canDecide: boolean;
  @ApiProperty({ description: 'Whether I may withdraw it' }) canCancel: boolean;
}

export class ApprovalCountsDto {
  @ApiProperty({ description: 'Waiting for me' }) waiting: number;
  @ApiProperty({ description: 'Mine that wait for others' }) mine: number;
}

export class SetApprovalDelegationDto {
  @ApiProperty({ format: 'uuid', description: 'Who decides in my place' })
  @IsUUID()
  delegateId: string;

  @ApiProperty({ example: '2027-01-10' })
  @Matches(CIVIL_DATE)
  startsOn: string;

  @ApiProperty({ example: '2027-01-20', description: 'The last day' })
  @Matches(CIVIL_DATE)
  endsOn: string;
}

export class ApprovalDelegationDto {
  @ApiProperty({ type: ApprovalPersonDto }) delegate: ApprovalPersonDto;
  @ApiProperty({ example: '2027-01-10' }) startsOn: string;
  @ApiProperty({ example: '2027-01-20' }) endsOn: string;
  @ApiProperty({ description: 'Whether they stand in for me today' }) isOn: boolean;
}

export class MyApprovalDelegationDto {
  @ApiProperty({ type: ApprovalDelegationDto, nullable: true })
  delegation: ApprovalDelegationDto | null;
}
