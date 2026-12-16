import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class InvitationRefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

export class InvitationResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() email: string;
  @ApiProperty({ enum: ['ar', 'en'] }) locale: string;
  @ApiPropertyOptional({
    type: InvitationRefDto,
    nullable: true,
    description: 'null: the default role',
  })
  role: InvitationRefDto | null;
  @ApiPropertyOptional({ type: InvitationRefDto, nullable: true })
  invitedBy: InvitationRefDto | null;
  @ApiPropertyOptional({
    nullable: true,
    type: Date,
    description: 'null: the email could not be sent (send it again)',
  })
  sentAt: Date | null;
  @ApiProperty() expiresAt: Date;
  @ApiProperty({ description: 'The link no longer works: send it again' }) expired: boolean;
  @ApiProperty() createdAt: Date;
}

export class InvitationPreviewDto {
  @ApiProperty() email: string;
  @ApiProperty() expiresAt: Date;
}

export class AcceptedInvitationDto {
  @ApiProperty({ description: 'Sign in with it and the chosen password' }) email: string;
}
