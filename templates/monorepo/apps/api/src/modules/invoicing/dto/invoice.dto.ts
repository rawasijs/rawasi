import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { IsOmittable, LookupQueryDto, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { ZATCA_VAT_CATEGORIES } from '@rawasi/zatca';

export const INVOICE_KINDS = ['invoice', 'credit-note'] as const;
/** The categories that carry no VAT: each needs its reason. */
export const UNTAXED_CATEGORIES = ['Z', 'E', 'O'] as const;
export const INVOICE_STATUSES = ['draft', 'issued'] as const;
export const INVOICE_TYPES = ['standard', 'simplified'] as const;
export const ZATCA_STATUSES = ['off', 'pending', 'cleared', 'reported', 'rejected'] as const;
/** UNTDID 4461: 10 cash, 30 transfer, 48 card, 1 not said. */
export const PAYMENT_MEANS = ['10', '30', '48', '1'] as const;
/** ZATCA's schemes for the buyer's other identifier. */
export const BUYER_ID_SCHEMES = [
  'NAT',
  'IQA',
  'TIN',
  'CRN',
  'PAS',
  'MOM',
  'MLS',
  'SAG',
  'GCC',
  'OTH',
] as const;

/** A national address, part by part (a full one makes a business buyer's invoice standard). */
export class NationalAddressDto {
  @ApiPropertyOptional({ example: 'King Fahd Road' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  street?: string;

  @ApiPropertyOptional({ example: '1234', description: 'Four digits' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  buildingNumber?: string;

  @ApiPropertyOptional({ example: '5678', description: 'Four digits' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  additionalNumber?: string;

  @ApiPropertyOptional({ example: 'Al Olaya' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  district?: string;

  @ApiPropertyOptional({ example: 'Riyadh' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({ example: '12345', description: 'Five digits' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  postalCode?: string;

  @ApiPropertyOptional({ example: 'SA', description: 'ISO 3166-1 alpha-2; SA when left out' })
  @IsOptional()
  @Matches(/^[A-Za-z]{2}$/)
  country?: string;
}

export class BuyerIdentificationDto {
  @ApiProperty({ enum: BUYER_ID_SCHEMES, description: 'NAT: a citizen’s national ID' })
  @IsIn(BUYER_ID_SCHEMES)
  scheme: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  id: string;
}

export class TaxInvoiceBuyerDto {
  @ApiPropertyOptional({ example: 'شركة المثال التجارية' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({
    example: 'accounts@example.com',
    description: 'The invoice is emailed there once issued',
  })
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @ApiPropertyOptional({ example: '300000000000003', description: '15 digits, 3 first and last' })
  @IsOptional()
  @Matches(/^3\d{13}3$/, { message: 'vatNumber must be 15 digits, starting and ending with 3' })
  vatNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  crNumber?: string;

  @ApiPropertyOptional({ type: NationalAddressDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => NationalAddressDto)
  address?: NationalAddressDto;

  @ApiPropertyOptional({ type: BuyerIdentificationDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => BuyerIdentificationDto)
  identification?: BuyerIdentificationDto;
}

export class TaxInvoiceLineInputDto {
  @ApiProperty({ example: 'استشارة' })
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  name: string;

  @ApiProperty({ example: 1, description: 'Up to three decimals' })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(1_000_000)
  quantity: number;

  @ApiProperty({ example: 10_000, description: 'Halalas, before VAT' })
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  unitPrice: number;

  @ApiPropertyOptional({
    enum: ZATCA_VAT_CATEGORIES,
    description: 'S standard (15%, the default), Z zero rated, E exempt, O out of scope',
  })
  @IsOptional()
  @IsIn(ZATCA_VAT_CATEGORIES)
  vatCategory?: 'S' | 'Z' | 'E' | 'O';
}

/** Why a category carries no VAT: ZATCA's code, and a text for VATEX-SA-OOS. */
export class VatExemptionDto {
  @ApiProperty({ example: 'VATEX-SA-30' })
  @IsString()
  @MaxLength(30)
  code: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}

export class VatExemptionsDto {
  @ApiPropertyOptional({ type: VatExemptionDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => VatExemptionDto)
  Z?: VatExemptionDto;

  @ApiPropertyOptional({ type: VatExemptionDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => VatExemptionDto)
  E?: VatExemptionDto;

  @ApiPropertyOptional({ type: VatExemptionDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => VatExemptionDto)
  O?: VatExemptionDto;
}

/** A picker's page of ZATCA's reasons, for one category of untaxed lines. */
export class LookupExemptionReasonDto extends LookupQueryDto {
  @ApiProperty({ enum: UNTAXED_CATEGORIES, description: 'Z zero rated, E exempt, O out of scope' })
  @IsIn(UNTAXED_CATEGORIES)
  category: (typeof UNTAXED_CATEGORIES)[number];
}

export class ExemptionReasonDto {
  @ApiProperty({ example: 'VATEX-SA-30', description: 'ZATCA’s code' }) id: string;
  @ApiProperty({ example: 'التوريدات العقارية (السكنية)' }) label: string;
}

/** A draft, whole: saving it again replaces it. */
export class SaveTaxInvoiceDto {
  @ApiProperty({ type: TaxInvoiceBuyerDto })
  @ValidateNested()
  @Type(() => TaxInvoiceBuyerDto)
  buyer: TaxInvoiceBuyerDto;

  @ApiProperty({ type: [TaxInvoiceLineInputDto] })
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => TaxInvoiceLineInputDto)
  lines: TaxInvoiceLineInputDto[];

  @ApiPropertyOptional({ type: VatExemptionsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => VatExemptionsDto)
  exemptions?: VatExemptionsDto;

  @ApiPropertyOptional({
    enum: PAYMENT_MEANS,
    description: '10 cash (default), 30 transfer, 48 card',
  })
  @IsOmittable()
  @IsIn(PAYMENT_MEANS)
  paymentMeans?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

/** A credit note: why, and what it takes back (every line of the invoice when left out). */
export class TaxCreditNoteDto {
  @ApiProperty({ example: 'Returned goods' })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason: string;

  @ApiPropertyOptional({ type: [TaxInvoiceLineInputDto] })
  @IsOptional()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => TaxInvoiceLineInputDto)
  lines?: TaxInvoiceLineInputDto[];
}

/** Where to email an issued document: the buyer's address when left out. */
export class SendTaxInvoiceDto {
  @ApiPropertyOptional({ example: 'accounts@example.com' })
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;
}

export class SentTaxInvoiceDto {
  @ApiProperty({ description: 'Where it goes (in a moment, by a background job)' }) email: string;
}

export class ListTaxInvoicesDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({ enum: INVOICE_KINDS })
  @IsOptional()
  @IsIn(INVOICE_KINDS)
  kind?: (typeof INVOICE_KINDS)[number];

  @ApiPropertyOptional({ enum: INVOICE_STATUSES })
  @IsOptional()
  @IsIn(INVOICE_STATUSES)
  status?: (typeof INVOICE_STATUSES)[number];

  @ApiPropertyOptional({ enum: ZATCA_STATUSES })
  @IsOptional()
  @IsIn(ZATCA_STATUSES)
  zatcaStatus?: (typeof ZATCA_STATUSES)[number];
}

export class TaxInvoiceLineDto {
  @ApiProperty() name: string;
  @ApiProperty() quantity: number;
  @ApiProperty({ description: 'Halalas, before VAT' }) unitPrice: number;
  @ApiProperty({ enum: ZATCA_VAT_CATEGORIES }) vatCategory: 'S' | 'Z' | 'E' | 'O';
  @ApiProperty({ description: 'Per cent' }) vatRate: number;
  @ApiProperty({ description: 'Halalas: quantity × price' }) net: number;
}

export class ZatcaMessageDto {
  @ApiProperty() code: string;
  @ApiProperty() message: string;
}

/** What ZATCA made of the document. */
export class TaxInvoiceZatcaDto {
  @ApiProperty({ enum: ZATCA_STATUSES }) status: (typeof ZATCA_STATUSES)[number];
  @ApiProperty({ nullable: true, type: Number, description: 'Its place in the unit’s chain' })
  counter: number | null;
  @ApiProperty({ type: [ZatcaMessageDto] }) errors: ZatcaMessageDto[];
  @ApiProperty({ type: [ZatcaMessageDto] }) warnings: ZatcaMessageDto[];
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) sentAt: Date | null;
}

export class TaxInvoiceRefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ nullable: true, type: String }) number: string | null;
}

/** A row of the list. */
export class TaxInvoiceSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: INVOICE_KINDS }) kind: (typeof INVOICE_KINDS)[number];
  @ApiProperty({ enum: INVOICE_STATUSES }) status: (typeof INVOICE_STATUSES)[number];
  @ApiProperty({ nullable: true, type: String }) number: string | null;
  @ApiProperty({ enum: INVOICE_TYPES }) type: (typeof INVOICE_TYPES)[number];
  @ApiProperty({ nullable: true, type: String }) buyerName: string | null;
  @ApiProperty({ description: 'Halalas, VAT included' }) grandTotal: number;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) issuedAt: Date | null;
  @ApiProperty({ enum: ZATCA_STATUSES }) zatcaStatus: (typeof ZATCA_STATUSES)[number];
  @ApiProperty({ format: 'date-time' }) createdAt: Date;
}

/** An invoice or a credit note, whole. */
export class TaxInvoiceDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: INVOICE_KINDS }) kind: (typeof INVOICE_KINDS)[number];
  @ApiProperty({ enum: INVOICE_STATUSES }) status: (typeof INVOICE_STATUSES)[number];
  @ApiProperty({ nullable: true, type: String }) number: string | null;
  @ApiProperty({ enum: INVOICE_TYPES }) type: (typeof INVOICE_TYPES)[number];
  @ApiProperty({ type: TaxInvoiceBuyerDto }) buyer: TaxInvoiceBuyerDto;
  @ApiProperty({ type: [TaxInvoiceLineDto] }) lines: TaxInvoiceLineDto[];
  @ApiProperty({ type: VatExemptionsDto, nullable: true }) exemptions: VatExemptionsDto | null;
  @ApiProperty({ enum: PAYMENT_MEANS }) paymentMeans: string;
  @ApiProperty({ nullable: true, type: String }) notes: string | null;
  @ApiProperty({ description: 'Halalas, before VAT' }) net: number;
  @ApiProperty({ description: 'Halalas' }) vatTotal: number;
  @ApiProperty({ description: 'Halalas, VAT included' }) grandTotal: number;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) issuedAt: Date | null;
  @ApiProperty({ type: TaxInvoiceRefDto, nullable: true, description: 'A credit note’s invoice' })
  corrects: TaxInvoiceRefDto | null;
  @ApiProperty({ nullable: true, type: String }) correctionReason: string | null;
  @ApiProperty({ type: [TaxInvoiceRefDto], description: 'An invoice’s credit notes' })
  creditNotes: TaxInvoiceRefDto[];
  @ApiProperty({ description: 'Halalas an invoice’s credit notes still may take back' })
  creditable: number;
  @ApiProperty({ nullable: true, type: String, description: 'The QR’s payload (base64 TLV)' })
  qr: string | null;
  @ApiProperty({ type: TaxInvoiceZatcaDto }) zatca: TaxInvoiceZatcaDto;
  @ApiProperty({ format: 'date-time' }) createdAt: Date;
  @ApiProperty({ format: 'date-time' }) updatedAt: Date;
}
