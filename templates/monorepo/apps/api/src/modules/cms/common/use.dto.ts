import { ApiProperty } from '@nestjs/swagger';
import { SUPPORTED_LOCALES } from '@rawasi/shared';

export const USE_KINDS = ['contact', 'page', 'post', 'shared'] as const;
export type UseKind = (typeof USE_KINDS)[number];

/** What shows a record of the site's (a form, a shared section): why it cannot be deleted. */
export class CmsUseDto {
  @ApiProperty({
    enum: [...USE_KINDS],
    description: '`contact`: the site’s contact page; `shared`: a shared section',
  })
  kind: UseKind;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) id: string | null;
  @ApiProperty({ type: String, nullable: true }) title: string | null;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES], nullable: true, type: String })
  locale: string | null;
}
