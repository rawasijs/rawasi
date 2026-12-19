import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Connects the organization's number: its id and a token from Meta's WhatsApp Manager. */
export class ConnectWhatsAppNumberDto {
  @ApiProperty({ example: '106540352242922', description: 'The phone number ID in Meta’s app' })
  @Transform(trim)
  @Matches(/^\d{5,30}$/)
  phoneNumberId: string;

  @ApiProperty({ description: 'A system user’s access token with whatsapp_business_messaging' })
  @Transform(trim)
  @IsString()
  @MinLength(20)
  @MaxLength(1024)
  accessToken: string;
}

export class WhatsAppNumberDto {
  @ApiProperty() connected: boolean;
  @ApiPropertyOptional({ nullable: true, type: String }) phoneNumberId: string | null;
  @ApiPropertyOptional({ nullable: true, type: String, example: '+966 55 123 4567' })
  displayPhone: string | null;
  @ApiPropertyOptional({ nullable: true, type: String }) verifiedName: string | null;
  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  connectedAt: Date | null;
  @ApiProperty({
    description:
      'The app’s webhook can receive messages (WHATSAPP_APP_SECRET and WHATSAPP_VERIFY_TOKEN are set)',
  })
  webhookReady: boolean;
  @ApiProperty({ example: '/api/v1/whatsapp/webhook', description: 'On the API’s address' })
  webhookPath: string;
}

export class WhatsAppConversationDto {
  @ApiProperty({ example: '966551234567', description: 'The customer’s number, digits only' })
  contact: string;
  @ApiPropertyOptional({ nullable: true, type: String }) contactName: string | null;
  @ApiProperty() lastMessageAt: Date;
  @ApiPropertyOptional({ nullable: true, type: String }) lastText: string | null;
  @ApiProperty({ enum: ['in', 'out'] }) lastDirection: 'in' | 'out';
  @ApiProperty({ description: 'Messages from the customer since the organization last wrote' })
  unanswered: number;
  @ApiProperty({
    description: 'Free text may be sent: the customer wrote within 24 hours. Else a template.',
  })
  canReply: boolean;
}

export class WhatsAppSenderDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

export class WhatsAppMessageDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: ['in', 'out'] }) direction: 'in' | 'out';
  @ApiProperty({ example: 'text', description: 'text, image, document, template, …' })
  type: string;
  @ApiPropertyOptional({ nullable: true, type: String }) text: string | null;
  @ApiPropertyOptional({
    nullable: true,
    type: String,
    enum: ['sent', 'delivered', 'read', 'failed'],
    description: 'For a message out',
  })
  status: 'sent' | 'delivered' | 'read' | 'failed' | null;
  @ApiProperty() at: Date;
  @ApiPropertyOptional({ nullable: true, type: WhatsAppSenderDto })
  sentBy: WhatsAppSenderDto | null;
}

export class SentWhatsAppMessageDto {
  @ApiPropertyOptional({ nullable: true, type: String }) messageId: string | null;
}
