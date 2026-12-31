import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsObject, ValidateIf } from 'class-validator';
import {
  CHECK_CODES,
  TEST_RESULTS,
  type CheckCode,
  type TestResult,
} from '../../integrations/common/checks';
import { PROVIDER_NAMES, type ProviderName } from '../common/providers';

export class PaymentGatewayFieldDto {
  @ApiProperty() key: string;
  @ApiProperty({ enum: ['text', 'secret'] }) kind: 'text' | 'secret';
  @ApiProperty() required: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'What is kept; the end of it only, for a secret',
  })
  value: string | null;
}
export class PaymentGatewayProviderDto {
  @ApiProperty({ enum: PROVIDER_NAMES }) name: ProviderName;
  @ApiProperty({ type: [PaymentGatewayFieldDto] }) fields: PaymentGatewayFieldDto[];
}
export class PaymentGatewaySettingsDto {
  @ApiProperty({ enum: PROVIDER_NAMES, nullable: true, type: String })
  provider: ProviderName | null;
  @ApiProperty({ type: [PaymentGatewayProviderDto] }) providers: PaymentGatewayProviderDto[];
  @ApiProperty({ description: 'Where the gateway tells of a payment: written in its dashboard' })
  webhookUrl: string;
}

export class SavePaymentGatewayDto {
  @ApiProperty({ enum: PROVIDER_NAMES })
  @IsIn(PROVIDER_NAMES)
  provider: ProviderName;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'string' },
    description: 'By field; a secret left out or empty stays as it was',
  })
  @ValidateIf((_, v) => v !== undefined)
  @IsObject()
  values?: Record<string, string>;
}

export class PaymentGatewayTestDto {
  @ApiProperty({ enum: TEST_RESULTS }) result: TestResult;
  @ApiProperty({ enum: CHECK_CODES }) code: CheckCode;
  @ApiProperty({ type: 'object', additionalProperties: { type: 'string' } })
  meta: Record<string, string>;
}
