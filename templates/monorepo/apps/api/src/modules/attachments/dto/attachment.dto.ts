import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength } from 'class-validator';

/** The record a file belongs to: its resource (as in the permission catalog) and its id. */
export class AttachmentTargetDto {
  @ApiProperty({ example: 'invoices', description: 'The record’s resource (kebab-case)' })
  @IsString()
  @Matches(/^[a-z][a-z0-9-]*$/, { message: 'entityType must be a resource: invoices' })
  @MaxLength(80)
  entityType: string;

  @ApiProperty({ example: '5f0c2b1e-0000-4000-8000-000000000001' })
  @IsString()
  @Matches(/^[A-Za-z0-9_-]+$/, { message: 'entityId must be a record’s id' })
  @MaxLength(80)
  entityId: string;
}

export class AttachmentUploaderDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

export class AttachmentDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'invoices' }) entityType: string;
  @ApiProperty() entityId: string;
  @ApiProperty({ example: 'invoice-1043.pdf' }) fileName: string;
  @ApiProperty({ example: 'application/pdf' }) contentType: string;
  @ApiProperty({ description: 'Bytes' }) size: number;
  @ApiProperty({ type: AttachmentUploaderDto, nullable: true })
  uploadedBy: AttachmentUploaderDto | null;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
}
