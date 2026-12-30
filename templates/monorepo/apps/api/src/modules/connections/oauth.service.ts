import { createHash } from 'node:crypto';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { RefreshTokens, type Principal } from '@rawasi/nest-auth';
import { generateToken, hashToken, safeEqual } from '@rawasi/server';
import { cleanText, truncateText } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ENV, type Env } from '../../config/env';
import { PrismaService } from '../../database/prisma.service';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';
import { connectionEntry, logScope } from './connection-dto';
// rawasi:end audit
import { addresses } from './addresses';
import { ACCESS_MINUTES, CODE_SECONDS, OAUTH_SCOPE, TOKEN_PREFIX } from './connections.constants';
import type {
  OauthClientMadeDto,
  CreateOauthClientDto,
  OauthAllowDto,
  OauthAllowedDto,
  OauthRequestDto,
  OauthRequestInfoDto,
} from './dto/oauth.dto';
import {
  CONNECTIONS_REPOSITORY,
  type ClientRow,
  type CodeRow,
  type ConnectionRow,
  type IConnectionsRepository,
} from './interfaces/connections.repository.interface';
import {
  CONNECTIONS_SERVICE,
  type IConnectionsService,
} from './interfaces/connections.service.interface';
import type { IOauthService, OauthInput, OauthTokens } from './interfaces/oauth.service.interface';
import { OauthError } from './oauth-error';
import { isRedirectUri, matchesRedirect, returnsTo, withQuery } from './redirect-uris';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** What an app that gave no name is called. */
const NAMELESS = 'MCP';

/**
 * Signing in from an app (Claude, ChatGPT…) without copying a token: OAuth 2.1 as MCP asks for it.
 * The app introduces itself, the person reads who asks and chooses what to allow, and the app
 * takes its tokens with a code that works once and only for it (PKCE).
 */
@Injectable()
export class OauthService implements IOauthService {
  private readonly logger = new Logger(OauthService.name);

  constructor(
    @Inject(CONNECTIONS_REPOSITORY) private readonly connections: IConnectionsRepository,
    @Inject(CONNECTIONS_SERVICE) private readonly grants: IConnectionsService,
    private readonly refreshTokens: RefreshTokens,
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  async register(input: OauthInput) {
    const uris = input.redirect_uris;
    if (
      !Array.isArray(uris) ||
      uris.length === 0 ||
      uris.length > 10 ||
      !uris.every((u): u is string => typeof u === 'string' && isRedirectUri(u))
    )
      throw new OauthError(
        'invalid_redirect_uri',
        'redirect_uris: 1 to 10 addresses, each https, http on this computer, or an app’s own scheme',
      );
    const name =
      typeof input.client_name === 'string'
        ? truncateText(cleanText(input.client_name).replace(/\s+/g, ' ').trim(), 80)
        : '';
    const client = await this.connections.createClient({
      name: name || NAMELESS,
      redirectUris: uris,
    });
    return {
      client_id: client.id,
      client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000),
      client_name: client.name,
      redirect_uris: client.redirectUris,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
      scope: OAUTH_SCOPE,
    };
  }

  async createClient(_scopeId: string, dto: CreateOauthClientDto): Promise<OauthClientMadeDto> {
    if (!isRedirectUri(dto.redirectUri))
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR,
        'This address cannot be gone back to',
        { field: 'redirectUri' },
      );
    const secret = generateToken('mcpsecret');
    const client = await this.connections.createClient({
      name: dto.name,
      redirectUris: [dto.redirectUri],
      secretHash: hashToken(secret),
    });
    // rawasi:feature audit
    await this.audit.record({
      entityType: 'connections',
      entityId: client.id,
      action: 'created',
      description: client.name,
      after: { name: client.name, redirectUris: client.redirectUris },
      ...logScope(_scopeId),
    });
    // rawasi:end audit
    const a = addresses(this.env);
    return {
      clientId: client.id,
      clientSecret: secret,
      authorizationUrl: a.consent,
      tokenUrl: `${a.oauth}/token`,
      scope: OAUTH_SCOPE,
    };
  }

  async request(q: OauthRequestDto): Promise<OauthRequestInfoDto> {
    const client = await this.asking(q);
    return {
      name: client.name,
      returnsTo: returnsTo(q.redirectUri),
      refuseUrl: this.back(q, { error: 'access_denied' }),
    };
  }

  async allow(scopeId: string, me: Principal, dto: OauthAllowDto): Promise<OauthAllowedDto> {
    const client = await this.asking(dto);
    // Without a secret, the proof is all that ties the code to the app.
    if (!dto.codeChallenge && !client.secretHash)
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.CONNECT_REQUEST_INVALID,
        'This app must send code_challenge (PKCE)',
        { field: 'codeChallenge' },
      );
    if (dto.resource && !this.isThisServer(dto.resource))
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.CONNECT_REQUEST_INVALID,
        'The app asked for another server',
        { field: 'resource' },
      );
    const { heldBy } = await this.grants.granting(scopeId, me, dto.permissions);
    const code = generateToken('code');
    await this.connections.createCode({
      codeHash: hashToken(code),
      clientId: dto.clientId,
      userId: me.userId,
      scopeId,
      heldBy,
      permissions: [...new Set(dto.permissions)].sort(),
      redirectUri: dto.redirectUri,
      codeChallenge: dto.codeChallenge,
      expiresAt: new Date(this.now().getTime() + CODE_SECONDS * 1000),
    });
    return { redirectTo: this.back(dto, { code }) };
  }

  async token(sent: OauthInput, authorization?: string): Promise<OauthTokens> {
    const input = withBasic(sent, authorization);
    const resource = text(input, 'resource', false);
    if (resource && !this.isThisServer(resource))
      throw new OauthError('invalid_target', 'This server gives tokens for itself only');
    const grant = text(input, 'grant_type');
    if (grant === 'authorization_code') return await this.byCode(input);
    if (grant === 'refresh_token') return await this.byRefresh(input);
    throw new OauthError('unsupported_grant_type', 'authorization_code or refresh_token');
  }

  async revoke(input: OauthInput): Promise<void> {
    const hash = hashToken(text(input, 'token'));
    const now = this.now();
    const connectionId =
      (await this.connections.findByHash(hash))?.familyId ??
      (await this.connections.findByToken(hash, now))?.id;
    // An unknown token is as good as revoked (RFC 7009, 2.2). A pasted key is ended by its person.
    const row = connectionId ? await this.connections.find(connectionId, now) : null;
    if (row?.kind !== 'oauth') return;
    await this.end(row, now);
  }

  private async byCode(input: OauthInput): Promise<OauthTokens> {
    const now = this.now();
    const row = await this.connections.findCode(hashToken(text(input, 'code')));
    const wrong = new OauthError('invalid_grant', 'The code is wrong or has expired');
    if (
      !row ||
      row.clientId !== text(input, 'client_id') ||
      row.redirectUri !== text(input, 'redirect_uri') ||
      !proves(input, row.codeChallenge)
    )
      throw wrong;
    assertSecret(row.client, input);
    // Only the app itself gets here: a code it brings again has leaked, however late.
    if (row.usedAt) return this.usedTwice(row, now);
    if (row.expiresAt <= now || !(await this.stillHeld(row))) throw wrong;
    // One transaction: of two at once with the same code, the second waits and finds what it became.
    const connection = await this.prisma.$transaction(async (tx) => {
      if (!(await this.connections.useCode(row.id, now, tx))) return null;
      const made = await this.connections.create(
        {
          scopeId: row.scopeId,
          heldBy: row.heldBy,
          userId: row.userId,
          name: row.client.name,
          kind: 'oauth',
          clientId: row.clientId,
          permissions: row.permissions,
        },
        tx,
      );
      await this.connections.codeBecame(row.id, made.id, tx);
      await this.connections.endOthers(made, now, tx);
      // rawasi:feature audit
      await this.audit.record(
        // The app asked for its token: the change is the person's who allowed it.
        { ...connectionEntry('created', null, made), actor: { type: 'user', id: row.userId } },
        tx,
      );
      // rawasi:end audit
      return made;
    });
    if (!connection) return this.usedTwice(row, now);
    const { token, expiresAt } = await this.refreshTokens.issue(row.userId, now, connection.id);
    return this.tokens(connection.id, { token, expiresAt }, now);
  }

  /** Someone else has the code too: what it became ends (RFC 6749, 4.1.2). */
  private async usedTwice({ codeHash }: CodeRow, now: Date): Promise<never> {
    const became = (await this.connections.findCode(codeHash))?.connectionId;
    const connection = became ? await this.connections.find(became, now) : null;
    if (connection) {
      this.logger.warn(`A code came back: connection ended (id=${connection.id})`);
      await this.end(connection, now);
    }
    throw new OauthError('invalid_grant', 'The code was used already');
  }

  private async byRefresh(input: OauthInput): Promise<OauthTokens> {
    const now = this.now();
    const given = text(input, 'refresh_token');
    const clientId = text(input, 'client_id');
    const refused = new OauthError('invalid_grant', 'Connect again: the connection has ended');
    const had = await this.connections.findByHash(hashToken(given));
    const row = had && (await this.connections.find(had.familyId, now));
    if (!row || row.clientId !== clientId || !(await this.stillHeld(row))) throw refused;
    const client = await this.connections.findClient(clientId);
    if (!client) throw refused;
    assertSecret(client, input);
    const next = await this.refreshTokens.rotate(given, now);
    if (!next.ok) {
      if (next.reason === 'reused') {
        this.logger.warn(`A spent token came back: connection ended (id=${row.id})`);
        // rawasi:feature audit
        await this.audit.record(connectionEntry('deleted', row, null));
        // rawasi:end audit
      }
      throw refused;
    }
    return this.tokens(row.id, next, now);
  }

  private async end(row: ConnectionRow, now: Date): Promise<void> {
    await this.connections.end(row.id, now);
    // rawasi:feature audit
    await this.audit.record(connectionEntry('deleted', row, null));
    // rawasi:end audit
  }

  /** Its person may still act where it works, by the same membership. */
  private async stillHeld(of: { userId: string; scopeId: string; heldBy: string }) {
    const holder = await this.connections.holder(of.userId, of.scopeId);
    return holder !== null && holder.heldBy === of.heldBy;
  }

  /** The connection lives as long as its last refresh token. */
  private async tokens(
    connectionId: string,
    refresh: { token: string; expiresAt: Date },
    now: Date,
  ): Promise<OauthTokens> {
    const access = generateToken(TOKEN_PREFIX);
    await this.connections.addToken({
      connectionId,
      kind: 'access',
      tokenHash: hashToken(access),
      expiresAt: new Date(now.getTime() + ACCESS_MINUTES * 60_000),
    });
    await this.connections.update(connectionId, { expiresAt: refresh.expiresAt });
    return {
      access_token: access,
      token_type: 'Bearer',
      expires_in: ACCESS_MINUTES * 60,
      refresh_token: refresh.token,
      scope: OAUTH_SCOPE,
    };
  }

  /** The app that asks, if the way back is its own. A wrong one is never followed. */
  private async asking(q: OauthRequestDto): Promise<ClientRow> {
    const client = UUID.test(q.clientId) ? await this.connections.findClient(q.clientId) : null;
    if (!client || !matchesRedirect(q.redirectUri, client.redirectUris))
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.CONNECT_REQUEST_INVALID,
        'Start again from the app: this request is not one it made',
      );
    return client;
  }

  private back(q: OauthRequestDto, answer: { code?: string; error?: string }) {
    return withQuery(q.redirectUri, {
      ...answer,
      state: q.state,
      iss: addresses(this.env).issuer,
    });
  }

  private isThisServer(resource: string) {
    const a = addresses(this.env);
    const asked = resource.replace(/\/+$/, '');
    return asked === a.mcp || asked === a.issuer;
  }
}

/** The client id and secret of HTTP Basic, for a service that sends them so. */
function withBasic(input: OauthInput, authorization: string | undefined): OauthInput {
  const basic = /^Basic\s+(.+)$/i.exec(authorization ?? '')?.[1];
  if (!basic) return input;
  const [id = '', ...rest] = Buffer.from(basic, 'base64').toString('utf8').split(':');
  try {
    return {
      ...input,
      client_id: decodeURIComponent(id),
      client_secret: decodeURIComponent(rest.join(':')),
    };
  } catch {
    throw new OauthError('invalid_request', 'The Authorization header cannot be read');
  }
}

/**
 * PKCE: what the app kept is what it hashed. An app that has a proof for a code asked for without
 * one is refused: someone took the hash out of the address on its way (OAuth 2.1, 4.1.3).
 */
function proves(input: OauthInput, challenge: string | null): boolean {
  if (challenge === null) return input.code_verifier === undefined;
  const proof = createHash('sha256').update(text(input, 'code_verifier')).digest('base64url');
  return safeEqual(proof, challenge);
}

function assertSecret(client: ClientRow, input: OauthInput): void {
  if (!client.secretHash) return;
  const secret = text(input, 'client_secret', false);
  if (secret === undefined || !safeEqual(hashToken(secret), client.secretHash))
    throw new OauthError('invalid_client', 'The client secret is wrong');
}

function text(input: OauthInput, name: string): string;
function text(input: OauthInput, name: string, required: false): string | undefined;
function text(input: OauthInput, name: string, required = true) {
  const v = input[name];
  if (typeof v === 'string' && v.length > 0 && v.length <= 4000) return v;
  if (v === undefined && !required) return undefined;
  throw new OauthError('invalid_request', `${name} is required, once`);
}
