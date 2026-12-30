import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsOptional, IsString, IsUUID } from 'class-validator';
import { SearchPaginationQueryDto } from '@rawasi/nest-common';

export class FilterMemberDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Holding this role' })
  @IsOptional()
  @IsUUID()
  roleId?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'In this team' })
  @IsOptional()
  @IsUUID()
  teamId?: string;
}

export class ChangeMemberRoleDto {
  @ApiProperty({ format: 'uuid', description: 'One of this organization’s roles' })
  @IsUUID()
  roleId: string;
}

/** What a member may do in the organization, in full: it replaces what was there. */
export class SetMemberAccessDto {
  @ApiProperty({ format: 'uuid', description: 'Their role there, the base' })
  @IsUUID()
  roleId: string;

  @ApiProperty({ type: [String], description: 'Keys given to them besides their role’s' })
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  granted: string[];

  @ApiProperty({
    type: [String],
    description: 'Keys taken from them whatever their role gives; none of them also in `granted`',
  })
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  denied: string[];
}

export class MemberRoleDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() isOwner: boolean;
}

export class MemberTeamDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() isLead: boolean;
}

/** A person in the organization. */
export class MemberResponseDto {
  @ApiProperty({ format: 'uuid', description: 'The membership' }) id: string;
  @ApiProperty({ format: 'uuid', description: 'The person (their account)' }) userId: string;
  @ApiProperty() name: string;
  @ApiProperty() email: string;
  @ApiPropertyOptional({ nullable: true, type: String, example: '+966551234567' })
  mobile: string | null;
  @ApiProperty({ description: 'Their account can sign in' }) isActive: boolean;
  @ApiProperty({ type: MemberRoleDto }) role: MemberRoleDto;
  @ApiProperty({
    description: 'How many permissions were given to them or taken from them, besides their role',
  })
  ownPermissions: number;
  @ApiProperty({ type: [MemberTeamDto] }) teams: MemberTeamDto[];
  @ApiProperty() joinedAt: Date;
}

export class MemberAccessRoleDto extends MemberRoleDto {
  @ApiProperty({ type: [String] }) permissions: string[];
}

export const MEMBER_ACCESS_LOCKS = ['self', 'owner', 'above'] as const;
export type MemberAccessLock = (typeof MEMBER_ACCESS_LOCKS)[number];

/** What a member may do in the organization, and why. */
export class MemberAccessDto {
  @ApiProperty({ format: 'uuid', description: 'The membership' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() email: string;
  @ApiProperty({ type: MemberAccessRoleDto }) role: MemberAccessRoleDto;
  @ApiProperty({ type: [String] }) granted: string[];
  @ApiProperty({ type: [String] }) denied: string[];
  @ApiProperty({
    type: [String],
    description: 'What they end up with: the role’s keys and `granted`, less `denied`',
  })
  permissions: string[];
  @ApiProperty({
    type: [String],
    description: 'The keys the reader may give or take: the ones they hold',
  })
  grantable: string[];
  @ApiPropertyOptional({
    enum: MEMBER_ACCESS_LOCKS,
    nullable: true,
    type: String,
    description:
      'Why the reader cannot change it: it is their own (`self`), an owner is changed only by an owner (`owner`), or the member holds more than they do (`above`)',
  })
  locked: MemberAccessLock | null;
}

/** A member in a picker: by the person's id, which records point at (`ref:users`). */
export class MemberLookupDto {
  @ApiProperty({ format: 'uuid', description: 'The person’s id' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() email: string;
}
