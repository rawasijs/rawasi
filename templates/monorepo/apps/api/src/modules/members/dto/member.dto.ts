import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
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
  @ApiProperty({ type: [MemberTeamDto] }) teams: MemberTeamDto[];
  @ApiProperty() joinedAt: Date;
}

/** A member in a picker: by the person's id, which records point at (`ref:users`). */
export class MemberLookupDto {
  @ApiProperty({ format: 'uuid', description: 'The person’s id' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() email: string;
}
