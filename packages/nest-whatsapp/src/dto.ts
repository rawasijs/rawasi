import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

/** Free text (inside the 24 hours) or an approved template (any time). */
export class SendWhatsAppMessageDto {
  @ApiPropertyOptional({
    type: String,
    maxLength: 4096,
    description: 'Free text; only within 24 hours of the customer’s last message',
  })
  @ValidateIf((o: SendWhatsAppMessageDto) => o.template === undefined)
  @IsString()
  @MinLength(1)
  @MaxLength(4096)
  text?: string;

  @ApiPropertyOptional({ type: String, description: 'Approved template name' })
  @ValidateIf((o: SendWhatsAppMessageDto) => o.text === undefined)
  @IsString()
  @Matches(/^[a-z0-9_]{1,512}$/)
  template?: string;

  @ApiPropertyOptional({
    type: String,
    example: 'ar',
    description: 'Template language code as approved',
  })
  @ValidateIf((o: SendWhatsAppMessageDto) => o.template !== undefined)
  @IsString()
  @MaxLength(15)
  language?: string;

  @ApiPropertyOptional({ type: [String], description: 'Template body parameters in order' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(1024, { each: true })
  params?: string[];
}
