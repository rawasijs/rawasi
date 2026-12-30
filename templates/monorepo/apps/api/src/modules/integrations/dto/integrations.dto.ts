import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import { CHECK_CODES, TEST_RESULTS, type CheckCode, type TestResult } from '../common/checks';
import {
  FIELD_KINDS,
  SERVICES_DOCUMENTED,
  type FieldKind,
  type ServiceName,
} from '../common/services';

export const SOURCES = ['admin', 'server', 'none'] as const;

export class IntegrationFieldDto {
  @ApiProperty({ example: 'host' }) key: string;
  @ApiProperty({ enum: FIELD_KINDS, enumName: 'IntegrationFieldKind' }) kind: FieldKind;
  @ApiProperty() required: boolean;
  @ApiProperty({ type: String, nullable: true, description: 'A secret only as its last letters' })
  value: string | null;
}

export class IntegrationProviderDto {
  @ApiProperty({ example: 'smtp' }) name: string;
  @ApiProperty({ type: [IntegrationFieldDto] }) fields: IntegrationFieldDto[];
}

export class IntegrationTestDto {
  @ApiProperty({ enum: TEST_RESULTS, enumName: 'IntegrationTestResult' }) result: TestResult;
  @ApiProperty({ enum: CHECK_CODES, enumName: 'IntegrationCheckCode' }) code: CheckCode;
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    description: 'What its words say: a masked address (`to`), what the provider answered (`said`)',
  })
  meta: Record<string, string>;
  @ApiProperty() testedAt: Date;
}

export class IntegrationServiceDto {
  @ApiProperty({ enum: SERVICES_DOCUMENTED, enumName: 'IntegrationServiceName' })
  service: ServiceName;
  @ApiProperty({
    enum: SOURCES,
    enumName: 'IntegrationSource',
    description: '`admin`: set here; `server`: in the server’s own settings; `none`: nowhere yet',
  })
  source: (typeof SOURCES)[number];
  @ApiProperty({ type: String, nullable: true, description: 'In use; `none` when turned off here' })
  provider: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'What the server falls back to' })
  serverProvider: string | null;
  @ApiProperty({ description: 'Email never may: invitations and lost passwords need it' })
  mayBeOff: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Where the payment gateway tells of a payment; null for the others, or without API_URL',
  })
  webhookUrl: string | null;
  @ApiProperty({ type: [IntegrationProviderDto] }) providers: IntegrationProviderDto[];
  @ApiProperty({ type: IntegrationTestDto, nullable: true, description: 'Of what is in use now' })
  lastTest: IntegrationTestDto | null;
}

/** A provider and what it asks for, by the provider's own `fields`. */
export class SaveIntegrationDto {
  @ApiProperty({ example: 'smtp', description: 'One of the service’s providers; `none`: off' })
  @IsString()
  @MaxLength(30)
  provider: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'string' },
    description: 'By the provider’s `fields`; a secret left out keeps the one kept',
  })
  @IsOptional()
  @IsObject()
  values?: Record<string, unknown>;
}

/** Nothing for what is in use; else a provider and its values, typed and not saved yet. */
export class TestIntegrationDto {
  @ApiPropertyOptional({ example: 'smtp' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  provider?: string;

  @ApiPropertyOptional({ type: 'object', additionalProperties: { type: 'string' } })
  @IsOptional()
  @IsObject()
  values?: Record<string, unknown>;
}
