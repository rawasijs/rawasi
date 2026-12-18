import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { ZATCA_ENVIRONMENTS } from '@rawasi/zatca';

const text = (max: number) => [IsOptional(), IsString(), MaxLength(max)];
const apply =
  (...decorators: PropertyDecorator[]): PropertyDecorator =>
  (target, key) => {
    for (const d of decorators) d(target, key);
  };

/** The seller's legal details, as every invoice prints them. */
export class UpdateInvoicingSellerDto {
  @ApiPropertyOptional({ example: 'شركة رواسي للتقنية' })
  @apply(...text(200))
  legalName?: string;

  @ApiPropertyOptional({ example: 'Rawasi Tech Co.' })
  @apply(...text(200))
  nameEn?: string;

  @ApiPropertyOptional({ example: '300000000000003' })
  @apply(...text(15))
  vatNumber?: string;

  @ApiPropertyOptional({ example: '1010010000' })
  @apply(...text(50))
  crNumber?: string;

  @ApiPropertyOptional() @apply(...text(200)) street?: string;
  @ApiPropertyOptional() @apply(...text(10)) buildingNumber?: string;
  @ApiPropertyOptional() @apply(...text(10)) additionalNumber?: string;
  @ApiPropertyOptional() @apply(...text(100)) district?: string;
  @ApiPropertyOptional() @apply(...text(100)) city?: string;
  @ApiPropertyOptional() @apply(...text(10)) postalCode?: string;
}

export class InvoicingSellerDto {
  @ApiProperty() legalName: string;
  @ApiProperty({ nullable: true, type: String }) nameEn: string | null;
  @ApiProperty() vatNumber: string;
  @ApiProperty() crNumber: string;
  @ApiProperty() street: string;
  @ApiProperty() buildingNumber: string;
  @ApiProperty() additionalNumber: string;
  @ApiProperty() district: string;
  @ApiProperty() city: string;
  @ApiProperty() postalCode: string;
  @ApiProperty({
    type: [String],
    description:
      'What is missing before an invoice is issued: legalName, vatNumber, commercialRegistration, address',
  })
  gaps: string[];
}

/** The unit (EGS) as ZATCA's certificate names it. */
export class ZatcaUnitDetailsDto {
  @ApiPropertyOptional({ description: 'The branch, or in a VAT group the member’s TIN' })
  @apply(...text(100))
  organizationUnit?: string;

  @ApiPropertyOptional({ description: 'This unit’s name, unique to the taxpayer' })
  @apply(...text(100))
  commonName?: string;

  @ApiPropertyOptional({ description: 'The device’s serial' })
  @apply(...text(100))
  serial?: string;

  @ApiPropertyOptional({ description: 'Where the unit sits: the branch’s short address' })
  @apply(...text(100))
  location?: string;

  @ApiPropertyOptional({ example: 'Retail' })
  @apply(...text(100))
  industry?: string;
}

export class ConfigureZatcaDto {
  @ApiPropertyOptional({ enum: ZATCA_ENVIRONMENTS })
  @IsOptional()
  @IsIn(ZATCA_ENVIRONMENTS)
  environment?: 'sandbox' | 'simulation' | 'production';

  @ApiPropertyOptional({ type: ZatcaUnitDetailsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ZatcaUnitDetailsDto)
  unit?: ZatcaUnitDetailsDto;
}

export class ZatcaOtpDto {
  @ApiProperty({ example: '123345', description: 'From the Fatoora portal' })
  @IsString()
  @MinLength(1)
  @MaxLength(20)
  otp: string;
}

export class ZatcaCheckMessageDto {
  @ApiProperty() type: string;
  @ApiProperty() code: string;
  @ApiProperty() message: string;
}

export class ZatcaSampleResultDto {
  @ApiProperty({ example: 'standard-invoice' }) kind: string;
  @ApiProperty() status: string;
  @ApiProperty() passed: boolean;
  @ApiProperty({ type: [ZatcaCheckMessageDto] }) warnings: ZatcaCheckMessageDto[];
  @ApiProperty({ type: [ZatcaCheckMessageDto] }) errors: ZatcaCheckMessageDto[];
}

export class ZatcaRunDto {
  @ApiProperty({ enum: ZATCA_ENVIRONMENTS }) environment: string;
  @ApiProperty() passed: boolean;
  @ApiProperty({ description: 'Still counts: on this code and these legal details' })
  current: boolean;
  @ApiProperty({ nullable: true, type: String }) at: string | null;
  @ApiProperty({ type: [ZatcaSampleResultDto] }) results: ZatcaSampleResultDto[];
}

export class ZatcaLastConnectDto {
  @ApiProperty() at: string;
  @ApiProperty() passed: boolean;
  @ApiProperty({ type: [ZatcaSampleResultDto] }) results: ZatcaSampleResultDto[];
  @ApiPropertyOptional() error?: string;
}

export class ZatcaUnitDetailsShownDto {
  @ApiProperty() organizationUnit: string;
  @ApiProperty() commonName: string;
  @ApiProperty() serial: string;
  @ApiProperty() location: string;
  @ApiProperty() industry: string;
}

/** Where the seller's unit stands with ZATCA. */
export class ZatcaStateDto {
  @ApiProperty({ enum: ZATCA_ENVIRONMENTS }) environment: string;
  @ApiProperty({ type: ZatcaUnitDetailsShownDto }) unit: ZatcaUnitDetailsShownDto;
  @ApiProperty() connected: boolean;
  @ApiProperty({ nullable: true, type: String }) connectedAt: string | null;
  @ApiProperty({ nullable: true, type: String }) certificateNotAfter: string | null;
  @ApiProperty({ nullable: true, type: Number, description: 'Warn from 30, then renew' })
  certificateDaysLeft: number | null;
  @ApiProperty({ description: 'Connected on production: issued invoices are signed and sent' })
  live: boolean;
  @ApiProperty({ type: [String] }) sellerGaps: string[];
  @ApiProperty({ type: [ZatcaRunDto] }) runs: ZatcaRunDto[];
  @ApiProperty({ enum: ZATCA_ENVIRONMENTS, isArray: true }) allowedEnvironments: string[];
  @ApiProperty({ type: ZatcaLastConnectDto, nullable: true })
  lastConnect: ZatcaLastConnectDto | null;
}
