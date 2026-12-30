import { createHash } from 'node:crypto';
import type { RefreshTokens } from '@rawasi/nest-auth';
import { hashToken } from '@rawasi/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IConnectionsService } from '../interfaces/connections.service.interface';
import { OauthService } from '../oauth.service';
import { STAFF_SCOPE } from '../scope';
import {
  asRepo,
  CLIENT,
  clientRow,
  codeRow,
  connectionRow,
  connectionsRepo,
  inTransaction,
  me,
  NOW,
  testEnv,
  type MockedRepo,
} from './fixtures';

const VERIFIER = 'v'.repeat(50);
const CHALLENGE = createHash('sha256').update(VERIFIER).digest('base64url');
const REDIRECT = 'https://claude.ai/cb';
const asked = { clientId: CLIENT, redirectUri: REDIRECT, state: 's 1' };
const code = codeRow({ codeChallenge: CHALLENGE });
const exchange = {
  grant_type: 'authorization_code',
  code: 'code_x',
  client_id: CLIENT,
  redirect_uri: REDIRECT,
  code_verifier: VERIFIER,
};
const later = new Date(NOW.getTime() + 90 * 86_400_000);

describe('OauthService', () => {
  let repo: MockedRepo;
  let refresh: { issue: ReturnType<typeof vi.fn>; rotate: ReturnType<typeof vi.fn> };
  let grants: { granting: ReturnType<typeof vi.fn> };
  // rawasi:feature audit
  const audit = { record: vi.fn() };
  // rawasi:end audit
  let service: OauthService;
  beforeEach(() => {
    repo = connectionsRepo();
    refresh = {
      issue: vi.fn().mockResolvedValue({ token: 'mcpr_1', expiresAt: later }),
      rotate: vi.fn().mockResolvedValue({ ok: true, token: 'mcpr_2', expiresAt: later }),
    };
    grants = {
      granting: vi.fn().mockResolvedValue({ heldBy: STAFF_SCOPE, permissions: ['users:view'] }),
    };
    // rawasi:feature audit
    audit.record.mockReset();
    // rawasi:end audit
    service = new OauthService(
      asRepo(repo),
      grants as unknown as IConnectionsService,
      refresh as unknown as RefreshTokens,
      inTransaction,
      testEnv({ APP_URL: 'https://app.acme.sa' }),
      () => NOW,
      // rawasi:feature audit
      audit,
      // rawasi:end audit
    );
  });

  it('registers an app by its name and its way back, without a secret', async () => {
    expect(
      await service.register({
        client_name: '  Claude\u202e  Code ',
        redirect_uris: [REDIRECT],
        token_endpoint_auth_method: 'client_secret_post',
      }),
    ).toMatchObject({
      client_id: CLIENT,
      client_name: 'Claude Code',
      token_endpoint_auth_method: 'none',
    });
    for (const redirect_uris of [undefined, [], ['javascript:alert(1)'], [REDIRECT, 5]])
      await expect(service.register({ redirect_uris })).rejects.toMatchObject({
        code: 'invalid_redirect_uri',
      });
  });

  it('says who asks, and never follows a way back the app did not register', async () => {
    expect(await service.request(asked)).toEqual({
      name: 'Claude',
      returnsTo: 'claude.ai',
      refuseUrl: `${REDIRECT}?error=access_denied&state=s+1&iss=https%3A%2F%2Fapp.acme.sa`,
    });
    for (const wrong of [{ redirectUri: 'https://evil.example/cb' }, { clientId: 'x' }])
      await expect(service.request({ ...asked, ...wrong })).rejects.toMatchObject({ status: 400 });
  });

  it('gives a code for the person’s yes, kept as a hash for two minutes', async () => {
    const allow = {
      ...asked,
      codeChallenge: CHALLENGE,
      codeChallengeMethod: 'S256' as const,
      permissions: ['users:view'],
      resource: 'https://app.acme.sa/api/v1/mcp/',
    };
    const { redirectTo } = await service.allow(STAFF_SCOPE, me, allow);
    const given = new URL(redirectTo).searchParams.get('code')!;
    expect(repo.createCode).toHaveBeenCalledWith(
      expect.objectContaining({
        codeHash: hashToken(given),
        userId: 'u1',
        scopeId: STAFF_SCOPE,
        heldBy: STAFF_SCOPE,
        expiresAt: new Date(NOW.getTime() + 120_000),
      }),
    );
    expect(grants.granting).toHaveBeenCalledWith(STAFF_SCOPE, me, ['users:view']);
    await expect(
      service.allow(STAFF_SCOPE, me, { ...allow, resource: 'https://other.example/mcp' }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('gives no code to an app without a secret or a proof', async () => {
    await expect(
      service.allow(STAFF_SCOPE, me, { ...asked, permissions: ['users:view'] }),
    ).rejects.toMatchObject({ items: [{ code: 'CONNECT_REQUEST_INVALID' }] });
  });

  it('turns the code into a connection where it was allowed, and its tokens', async () => {
    repo.findCode.mockResolvedValue({ ...code, scopeId: 'o1', heldBy: 'm1' });
    repo.holder.mockResolvedValue({ heldBy: 'm1', permissions: [] });
    const tokens = await service.token(exchange);
    expect(tokens).toMatchObject({
      token_type: 'Bearer',
      expires_in: 3600,
      refresh_token: 'mcpr_1',
    });
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u1', scopeId: 'o1', heldBy: 'm1', kind: 'oauth' }),
      expect.anything(),
    );
    expect(repo.addToken).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'access', tokenHash: hashToken(tokens.access_token) }),
    );
    expect(repo.update).toHaveBeenCalledWith('c9', { expiresAt: later });
    // rawasi:feature audit
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'created', actor: { type: 'user', id: 'u1' } }),
      expect.anything(),
    );
    // rawasi:end audit
  });

  it('refuses a wrong proof, another app, another way back and an old code', async () => {
    repo.findCode.mockResolvedValue(code);
    for (const wrong of [
      { code_verifier: 'w'.repeat(50) },
      { client_id: 'another' },
      { redirect_uri: 'https://claude.ai/other' },
    ])
      await expect(service.token({ ...exchange, ...wrong })).rejects.toMatchObject({
        code: 'invalid_grant',
      });
    repo.findCode.mockResolvedValue({ ...code, expiresAt: NOW });
    await expect(service.token(exchange)).rejects.toMatchObject({ code: 'invalid_grant' });
    expect(repo.useCode).not.toHaveBeenCalled();
  });

  it('refuses a code whose person has since lost their place', async () => {
    repo.findCode.mockResolvedValue({ ...code, scopeId: 'o1', heldBy: 'm1' });
    for (const holder of [null, { heldBy: 'm2', permissions: ['users:view'] }]) {
      repo.holder.mockResolvedValue(holder);
      await expect(service.token(exchange)).rejects.toMatchObject({ code: 'invalid_grant' });
    }
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('ends the connection of a code used twice, one after the other or at once', async () => {
    const used = { ...code, usedAt: NOW, expiresAt: NOW, connectionId: 'c1' };
    repo.findCode.mockResolvedValue(used);
    await expect(service.token(exchange)).rejects.toMatchObject({ code: 'invalid_grant' });
    // The other request took it between the two reads of it.
    repo.findCode.mockResolvedValueOnce(code);
    repo.useCode.mockResolvedValue(false);
    await expect(service.token(exchange)).rejects.toMatchObject({ code: 'invalid_grant' });
    expect(repo.end.mock.calls).toEqual([
      ['c1', NOW],
      ['c1', NOW],
    ]);
    expect(repo.create).not.toHaveBeenCalled();
    // Whoever has the code and not the app's proof ends nothing.
    repo.findCode.mockResolvedValue(used);
    await expect(
      service.token({ ...exchange, code_verifier: 'w'.repeat(50) }),
    ).rejects.toMatchObject({ code: 'invalid_grant' });
    expect(repo.end).toHaveBeenCalledTimes(2);
  });

  it('refreshes for the same app and a person who still has their place, only', async () => {
    const again = { grant_type: 'refresh_token', refresh_token: 'mcpr_1', client_id: CLIENT };
    await expect(service.token(again)).rejects.toMatchObject({ code: 'invalid_grant' });
    repo.findByHash.mockResolvedValue({ familyId: 'c1', expiresAt: NOW });
    const row = connectionRow({ kind: 'oauth', clientId: CLIENT });
    repo.find.mockResolvedValue(row);
    expect(await service.token(again)).toMatchObject({ refresh_token: 'mcpr_2' });
    repo.find.mockResolvedValue({ ...row, clientId: 'another' });
    await expect(service.token(again)).rejects.toMatchObject({ code: 'invalid_grant' });
    repo.find.mockResolvedValue(row);
    repo.holder.mockResolvedValue(null);
    await expect(service.token(again)).rejects.toMatchObject({ code: 'invalid_grant' });
    expect(refresh.rotate).toHaveBeenCalledTimes(1);
  });

  it('refuses other grants, other servers and what is missing', async () => {
    await expect(service.token({ grant_type: 'password' })).rejects.toMatchObject({
      code: 'unsupported_grant_type',
    });
    await expect(
      service.token({ ...exchange, resource: 'https://other.example' }),
    ).rejects.toMatchObject({ code: 'invalid_target' });
    await expect(service.token({})).rejects.toMatchObject({ code: 'invalid_request' });
  });

  it('ends an app’s connection when it signs out; an unknown token is no error', async () => {
    await service.revoke({ token: 'unknown' });
    expect(repo.end).not.toHaveBeenCalled();
    repo.findByHash.mockResolvedValue({ familyId: 'c1' });
    await service.revoke({ token: 'a-key' });
    expect(repo.end).not.toHaveBeenCalled();
    repo.find.mockResolvedValue(connectionRow({ kind: 'oauth' }));
    await service.revoke({ token: 'mcpr_1' });
    expect(repo.end).toHaveBeenCalledWith('c1', NOW);
  });

  it('makes an app by hand, whose tokens take its secret and may go without PKCE', async () => {
    const made = await service.createClient(STAFF_SCOPE, {
      name: 'Gemini Enterprise',
      redirectUri: REDIRECT,
    });
    const { secretHash } = repo.createClient.mock.calls[0]![0] as { secretHash: string };
    expect(secretHash).toBe(hashToken(made.clientSecret));
    expect(made).toMatchObject({
      authorizationUrl: 'https://app.acme.sa/connect',
      tokenUrl: 'https://app.acme.sa/api/v1/oauth/token',
    });
    // rawasi:feature audit
    expect(JSON.stringify(audit.record.mock.calls)).not.toContain(secretHash);
    // rawasi:end audit
    await expect(
      service.createClient(STAFF_SCOPE, { name: 'X', redirectUri: 'javascript:alert(1)' }),
    ).rejects.toMatchObject({ items: [{ field: 'redirectUri' }] });

    repo.findCode.mockResolvedValue(codeRow({ client: clientRow({ secretHash }) }));
    const { code_verifier: _, ...form } = exchange;
    await expect(service.token(form)).rejects.toMatchObject({ code: 'invalid_client' });
    await expect(service.token({ ...form, client_secret: 'wrong' })).rejects.toMatchObject({
      code: 'invalid_client',
    });
    // It has a proof, and the code was asked for without one: the hash was taken on the way.
    await expect(
      service.token({ ...exchange, client_secret: made.clientSecret }),
    ).rejects.toMatchObject({ code: 'invalid_grant' });
    expect(repo.useCode).not.toHaveBeenCalled();
    const basic = Buffer.from(`${CLIENT}:${made.clientSecret}`).toString('base64');
    expect(await service.token(form, `Basic ${basic}`)).toMatchObject({ token_type: 'Bearer' });
  });
});
