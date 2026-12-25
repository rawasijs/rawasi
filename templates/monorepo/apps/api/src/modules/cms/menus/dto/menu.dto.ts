import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsIn } from 'class-validator';
import { SUPPORTED_LOCALES, type Locale } from '@rawasi/shared';
import { MENU_KEYS, type MenuKey } from '../../common/cms.constants';
import { LinkTargetDto } from '../../links/dto/link.dto';

export class MenuItemDto {
  @ApiProperty({ example: 'من نحن' }) label: string;
  @ApiProperty({ example: '/من-نحن', description: 'A path on the site, or an address elsewhere' })
  href: string;
  @ApiPropertyOptional({ description: 'One of the site’s icons, by name' }) icon?: string;
  @ApiPropertyOptional({ type: () => [MenuItemDto], description: 'One level under it at most' })
  children?: MenuItemDto[];
}

export class CmsMenuParamsDto {
  @ApiProperty({ enum: [...MENU_KEYS] })
  @IsIn(MENU_KEYS)
  key: MenuKey;

  @ApiProperty({ enum: [...SUPPORTED_LOCALES] })
  @IsIn(SUPPORTED_LOCALES)
  locale: Locale;
}

export class UpdateCmsMenuDto {
  @ApiProperty({ type: [MenuItemDto], description: 'Checked by `validateMenu` (@rawasi/cms)' })
  @IsArray()
  items: MenuItemDto[];
}

export class CmsMenuDto {
  @ApiProperty({ enum: [...MENU_KEYS] }) key: string;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
  @ApiProperty({ type: [MenuItemDto] }) items: MenuItemDto[];
  @ApiProperty({ type: [LinkTargetDto], description: 'The pages of the site its links open' })
  links: LinkTargetDto[];
  @ApiProperty({ type: Date, nullable: true, description: 'Null while it was never saved' })
  updatedAt: Date | null;
}
