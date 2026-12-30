import { Controller, Get, Inject } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import type { SectionFieldKind } from '@rawasi/cms';
import { RequirePermissions } from '@rawasi/nest-auth';
import { PERMISSIONS } from '../../../common/permissions';
import { ENV, type Env } from '../../../config/env';
import { SECTIONS } from '../common/sections';

const KINDS: SectionFieldKind[] = [
  'text',
  'longText',
  'lines',
  'media',
  'choice',
  'toggle',
  'link',
  'date',
  'icon',
  'pick',
  'items',
];

export class SectionFieldDto {
  @ApiProperty() name: string;
  @ApiProperty({ enum: KINDS }) kind: SectionFieldKind;
  @ApiPropertyOptional() required?: boolean;
  @ApiPropertyOptional({ description: 'Characters, or entries' }) max?: number;
  @ApiPropertyOptional() min?: number;
  @ApiPropertyOptional({ type: [String] }) options?: string[];
  @ApiPropertyOptional({ oneOf: [{ type: 'string' }, { type: 'boolean' }] })
  default?: string | boolean;
  @ApiPropertyOptional({ enum: ['image', 'film', 'any'] }) accept?: 'image' | 'film' | 'any';
  @ApiPropertyOptional({ example: 'forms', description: 'The list a `pick` chooses from' })
  from?: string;
  @ApiPropertyOptional({ type: () => [SectionFieldDto], description: 'Of each entry of `items`' })
  fields?: SectionFieldDto[];
}

export class SectionDefinitionDto {
  @ApiProperty({ example: 'scenes' }) type: string;
  @ApiProperty({ enum: ['cinema', 'content', 'action'] }) group: 'cinema' | 'content' | 'action';
  @ApiProperty({ type: [SectionFieldDto] }) fields: SectionFieldDto[];
  @ApiPropertyOptional({ description: 'Its ground is its own film or picture' })
  ownGround?: boolean;
}

export class CmsSectionsDto {
  @ApiProperty({
    description: 'The public site’s address: its `/studio` shows a page as it changes',
  })
  siteUrl: string;
  @ApiProperty({ type: [SectionDefinitionDto] }) sections: SectionDefinitionDto[];
}

@ApiTags('cms')
@Controller('cms/sections')
export class CmsSectionsController {
  constructor(@Inject(ENV) private readonly env: Env) {}

  @Get()
  @RequirePermissions(PERMISSIONS.cmsPages.view)
  @ApiOperation({ summary: 'The section types a page is built from, each with its fields' })
  @ApiOkResponse({ type: CmsSectionsDto })
  list(): CmsSectionsDto {
    return {
      siteUrl: this.env.SITE_URL,
      sections: Object.values(SECTIONS) as SectionDefinitionDto[],
    };
  }
}
