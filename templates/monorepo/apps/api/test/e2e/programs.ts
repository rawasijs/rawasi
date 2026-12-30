import { createHash } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';

type Tool = { name: string; description: string };
type Rpc<T> = { result: T };
type Called = { content: { text: string }[]; isError?: boolean };
export type Tokens = { access_token: string; refresh_token: string };

export const API = '/api/v1';
export const REDIRECT = 'http://localhost:4567/callback';
export const VERIFIER = 'a-secret-only-the-app-knows-until-it-asks-for-tokens';
export const CHALLENGE = createHash('sha256').update(VERIFIER).digest('base64url');

/** A program's own headers: its token and nothing else. */
export const program = (token: string) => ({ authorization: `Bearer ${token}` });

/** Claude, ChatGPT, Gemini… as the API meets them: over MCP, and signing in by OAuth. */
export function programsOf(app: INestApplication<App>) {
  const http = () => request(app.getHttpServer());
  const rpc = (token: string, method: string, params: object = {}, headers: object = {}) =>
    http()
      .post(`${API}/mcp`)
      .set({ ...program(token), ...headers })
      .set('Accept', 'application/json, text/event-stream')
      .send({ jsonrpc: '2.0', id: 1, method, params });
  return {
    rpc,
    tools: async (token: string) =>
      (
        (await rpc(token, 'tools/list').expect(200)).body as Rpc<{ tools: Tool[] }>
      ).result.tools.map((t) => t.name),
    call: async (token: string, name: string, args: object = {}, headers: object = {}) => {
      const params = { name, arguments: args };
      const res = await rpc(token, 'tools/call', params, headers).expect(200);
      const { result } = res.body as Rpc<Called>;
      return { isError: result.isError === true, text: result.content[0]!.text };
    },
    register: async (more: object = {}) =>
      (
        (
          await http()
            .post(`${API}/oauth/register`)
            .send({
              client_name: 'Claude',
              redirect_uris: ['http://localhost/callback'],
              token_endpoint_auth_method: 'none',
              ...more,
            })
            .expect(201)
        ).body as { client_id: string }
      ).client_id,
    /** The app's own request for tokens: a form, as OAuth has it. */
    take: (form: Record<string, string>) =>
      http().post(`${API}/oauth/token`).type('form').send(form),
  };
}
