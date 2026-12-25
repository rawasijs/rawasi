import { ApiProperty } from '@nestjs/swagger';

/** What a site is better with, in the order to do it: each is done, or still so many left. */
export const CHECKLIST = [
  'logo',
  'home',
  'menu',
  'contact',
  'whatsapp',
  'social',
  'links',
  'english',
  'analytics',
] as const;
export type ChecklistKey = (typeof CHECKLIST)[number];

export class ChecklistItemDto {
  @ApiProperty({
    enum: [...CHECKLIST],
    description:
      '`home`: the home page opens; `menu`: the header’s menu; `links`: links that open nothing; `english`: published pages with no English one',
  })
  key: ChecklistKey;
  @ApiProperty({ description: 'How many are left; none: it is done' }) left: number;
}

/** What the site still lacks, for the first screen of whoever runs it. */
export class CmsChecklistDto {
  @ApiProperty({ type: [ChecklistItemDto] }) items: ChecklistItemDto[];
}
