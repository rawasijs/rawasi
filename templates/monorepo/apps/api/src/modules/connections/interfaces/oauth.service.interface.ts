import type { Principal } from '@rawasi/nest-auth';
import type {
  OauthClientMadeDto,
  CreateOauthClientDto,
  OauthAllowDto,
  OauthAllowedDto,
  OauthRequestDto,
  OauthRequestInfoDto,
} from '../dto/oauth.dto';

export const OAUTH_SERVICE = Symbol('OAUTH_SERVICE');

/** What an app sent, as it came: checked field by field, answered in OAuth's own words. */
export type OauthInput = Record<string, unknown>;

export interface OauthTokens {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  refresh_token: string;
  scope: string;
}

export interface IOauthService {
  /** An app introduces itself (RFC 7591): it gets a name to ask with, and nothing else. */
  register(input: OauthInput): Promise<Record<string, unknown>>;
  /** An app a person sets up by hand, with a secret shown this once. */
  createClient(scopeId: string, dto: CreateOauthClientDto): Promise<OauthClientMadeDto>;
  /** Who asks, for the person to read before they answer. */
  request(q: OauthRequestDto): Promise<OauthRequestInfoDto>;
  /** The person's yes, for one scope: a code the app takes its tokens with. */
  allow(scopeId: string, me: Principal, dto: OauthAllowDto): Promise<OauthAllowedDto>;
  /** A code or a refresh token for tokens; `authorization`: the app's id and secret, sent as Basic. */
  token(input: OauthInput, authorization?: string): Promise<OauthTokens>;
  /** The app signs out: its connection ends. */
  revoke(input: OauthInput): Promise<void>;
}
