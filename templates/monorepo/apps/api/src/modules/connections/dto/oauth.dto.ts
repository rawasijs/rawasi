import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { IsOmittable } from '@rawasi/nest-common';
import { REDIRECT_MAX } from '../redirect-uris';

/** Who asks and where the answer goes: what the consent page has in its address. */
export class OauthRequestDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  clientId: string;

  @ApiProperty({ example: 'https://claude.ai/api/mcp/auth_callback' })
  @IsString()
  @MaxLength(REDIRECT_MAX)
  redirectUri: string;

  @ApiPropertyOptional({ description: 'The app’s own, sent back as it came' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  state?: string;
}

export class OauthRequestInfoDto {
  @ApiProperty({ description: 'What the app calls itself: anyone can write a name' })
  name: string;
  @ApiProperty({ example: 'claude.ai', description: 'Where the person is sent back to' })
  returnsTo: string;
  @ApiProperty({ description: 'Back to the app with a no' }) refuseUrl: string;
}

export class OauthAllowDto extends OauthRequestDto {
  @ApiPropertyOptional({
    description: 'PKCE: the hash of the app’s secret. Only an app with a client secret may omit it',
  })
  @IsOmittable()
  @Matches(/^[A-Za-z0-9_-]{43}$/)
  codeChallenge?: string;

  @ApiPropertyOptional({ enum: ['S256'] })
  @IsOmittable()
  @IsIn(['S256'])
  codeChallengeMethod?: 'S256';

  @ApiPropertyOptional({ description: 'The server the app wants a token for: this one' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  resource?: string;

  @ApiProperty({ type: [String], example: ['teams:view'] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @IsString({ each: true })
  permissions: string[];
}

/** An app set up by hand, for a service whose screen asks for a client id and a secret. */
export class CreateOauthClientDto {
  @ApiProperty({ example: 'Gemini Enterprise' })
  @IsString()
  @Length(2, 80)
  name: string;

  @ApiProperty({ example: 'https://vertexaisearch.cloud.google.com/oauth-redirect' })
  @IsString()
  @MaxLength(REDIRECT_MAX)
  redirectUri: string;
}

export class OauthClientMadeDto {
  @ApiProperty() clientId: string;
  @ApiProperty({ description: 'Shown this once' }) clientSecret: string;
  @ApiProperty() authorizationUrl: string;
  @ApiProperty() tokenUrl: string;
  @ApiProperty() scope: string;
}

export class OauthAllowedDto {
  @ApiProperty({ description: 'Send the person there: back to the app, with its code' })
  redirectTo: string;
}
