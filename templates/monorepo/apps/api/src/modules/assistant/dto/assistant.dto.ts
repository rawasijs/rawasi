import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class AssistantStatusDto {
  @ApiProperty({ description: 'The assistant is on (AI_PROVIDER is set)' }) enabled: boolean;
  @ApiProperty({ nullable: true, type: String, example: 'claude-opus-5-5' }) model: string | null;
  @ApiProperty({ description: 'Tokens this organization spent this month' }) used: number;
  @ApiProperty({ nullable: true, type: Number, description: 'Its monthly limit; null for none' })
  limit: number | null;
}

export class AssistantQuestionDto {
  @ApiProperty({ example: 'كم فاتورة لم تُدفع هذا الشهر؟' })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  text: string;
}

export class ConfirmAssistantProposalDto {
  @ApiProperty({ description: 'The proposal’s id, as it was shown' })
  @IsString()
  @MaxLength(200)
  id: string;
}

/** A change the assistant wants to make: it runs only on the person's Yes. */
export class AssistantProposalDto {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'Roles_create' }) tool: string;
  @ApiProperty({ example: 'Create a role' }) title: string;
  @ApiProperty({ example: 'POST' }) method: string;
  @ApiProperty({ example: '/api/v1/roles' }) path: string;
  @ApiProperty({ type: 'object', additionalProperties: true, description: 'Its exact inputs' })
  input: Record<string, unknown>;
}

/** What the person and the assistant said, as the screen shows it (tool calls left out). */
export class AssistantMessageDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: ['user', 'assistant'] }) role: 'user' | 'assistant';
  @ApiProperty() text: string;
  @ApiProperty({ format: 'date-time' }) createdAt: Date;
}

export class AssistantConversationSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() title: string;
  @ApiProperty({ format: 'date-time' }) updatedAt: Date;
}

export class AssistantConversationDto extends AssistantConversationSummaryDto {
  @ApiProperty({ type: [AssistantMessageDto] }) messages: AssistantMessageDto[];
  @ApiProperty({ type: AssistantProposalDto, nullable: true })
  proposal: AssistantProposalDto | null;
}

export class AssistantReplyDto {
  @ApiProperty({ format: 'uuid' }) conversationId: string;
  @ApiProperty({ description: 'The answer; empty when the model declined' }) text: string;
  @ApiProperty({ type: AssistantProposalDto, nullable: true })
  proposal: AssistantProposalDto | null;
  @ApiProperty({ description: 'The model declined to answer' }) refused: boolean;
}

export class AssistantProposalResultDto {
  @ApiProperty() ok: boolean;
  @ApiProperty({ description: 'The route’s HTTP status' }) status: number;
  @ApiPropertyOptional({ description: 'The route’s answer, cut' }) text?: string;
}
