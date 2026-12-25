import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UuidLookupQueryDto } from '@rawasi/nest-common';
import { IsOptional, IsUUID } from 'class-validator';

export class RegionLookupQueryDto extends UuidLookupQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'The regions of this country only' })
  @IsOptional()
  @IsUUID()
  countryId?: string;
}

export class GovernorateLookupQueryDto extends UuidLookupQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'The governorates of this region only' })
  @IsOptional()
  @IsUUID()
  regionId?: string;
}

export class CityLookupQueryDto extends UuidLookupQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'The cities of this region only' })
  @IsOptional()
  @IsUUID()
  regionId?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'The cities of this governorate only' })
  @IsOptional()
  @IsUUID()
  governorateId?: string;
}

export class CountryLookupDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'SA', description: 'ISO 3166-1' }) code: string;
  @ApiProperty({ example: 'المملكة العربية السعودية' }) name: string;
  @ApiProperty({ example: 'Saudi Arabia' }) nameEn: string;
  @ApiProperty({
    nullable: true,
    type: String,
    example: 'سعودي',
    description: 'None for a territory whose people hold another country’s nationality',
  })
  nationality: string | null;
  @ApiProperty({ nullable: true, type: String, example: 'Saudi' }) nationalityEn: string | null;
  @ApiProperty({ nullable: true, type: String, example: '+966' }) dialCode: string | null;
}

export class RegionLookupDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'SA-01', description: 'ISO 3166-2' }) code: string;
  @ApiProperty({ example: 'منطقة الرياض' }) name: string;
  @ApiProperty({ example: 'Riyadh Region' }) nameEn: string;
  @ApiProperty({ format: 'uuid' }) countryId: string;
}

export class GovernorateLookupDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'al-kharj' }) code: string;
  @ApiProperty({ example: 'الخرج' }) name: string;
  @ApiProperty({ example: 'Al Kharj' }) nameEn: string;
  @ApiProperty({ format: 'uuid' }) regionId: string;
  @ApiProperty({
    description: 'The city its region is governed from: listed beside the governorates, not one',
  })
  isRegionSeat: boolean;
}

export class CityLookupDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'riyadh' }) code: string;
  @ApiProperty({ example: 'الرياض' }) name: string;
  @ApiProperty({ example: 'Riyadh' }) nameEn: string;
  @ApiProperty({ format: 'uuid' }) regionId: string;
  @ApiProperty({
    example: 'منطقة الرياض',
    description: 'Its region’s name, to tell two cities of one name apart',
  })
  region: string;
  @ApiProperty({ nullable: true, type: String, format: 'uuid' }) governorateId: string | null;
  @ApiProperty({ nullable: true, type: Number, example: 24.7136 }) lat: number | null;
  @ApiProperty({ nullable: true, type: Number, example: 46.6753 }) lng: number | null;
}
