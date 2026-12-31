import type { ApiTool } from './openapi-tools';

export interface CallOptions {
  /** The API's own address, e.g. `http://127.0.0.1:3000` (the loopback). */
  baseUrl: string;
  /** The caller's credentials and context: authorization / x-api-key, accept-language, x-request-id. */
  headers: Record<string, string>;
  fetch?: typeof fetch;
  /** Longest answer handed to the model (default 100,000 characters). */
  maxChars?: number;
}

export interface ToolCallResult {
  isError: boolean;
  status: number;
  text: string;
}

export class ToolInputError extends Error {}

function encodeQuery(tool: ApiTool, args: Record<string, unknown>): string {
  const params = new URLSearchParams();
  for (const name of tool.queryParams) {
    const v = args[name];
    if (v === undefined || v === null || v === '') continue;
    for (const item of Array.isArray(v) ? v : [v]) params.append(name, String(item));
  }
  const s = params.toString();
  return s ? `?${s}` : '';
}

/**
 * Calls the tool's route over HTTP as the caller, so the route's guards, validation, audit and
 * rate limits apply exactly as for any other caller. Returns the answer as text for the model.
 */
export async function callTool(
  tool: ApiTool,
  args: Record<string, unknown>,
  options: CallOptions,
): Promise<ToolCallResult> {
  let path = tool.path;
  for (const name of tool.pathParams) {
    const v = args[name];
    if (v === undefined || v === null || v === '')
      throw new ToolInputError(`Missing path parameter: ${name}`);
    const segment = encodeURIComponent(typeof v === 'string' ? v : JSON.stringify(v));
    // A URL drops these: `/teams/../members/1` is another route than the one that was confirmed.
    if (segment === '.' || segment === '..')
      throw new ToolInputError(`Not a value for a path parameter: ${name}`);
    path = path.replace(`{${name}}`, () => segment);
  }
  const hasBody = tool.hasBody && args.body !== undefined;
  const res = await (options.fetch ?? fetch)(
    `${options.baseUrl.replace(/\/$/, '')}${path}${encodeQuery(tool, args)}`,
    {
      method: tool.method,
      headers: {
        accept: 'application/json',
        ...(hasBody ? { 'content-type': 'application/json' } : {}),
        ...options.headers,
      },
      ...(hasBody ? { body: JSON.stringify(args.body) } : {}),
      redirect: 'manual',
    },
  );
  const max = options.maxChars ?? 100_000;
  let text = res.status === 204 ? '(done, no content)' : await res.text();
  if (text.length > max)
    text = `${text.slice(0, max)}\n… (cut at ${max} characters; ask for a smaller page)`;
  return { isError: res.status >= 400, status: res.status, text };
}

/** Headers carried from the MCP request to each tool call, so it is the caller calling. */
export const PASSED_HEADERS = [
  'authorization',
  'x-api-key',
  'accept-language',
  'x-request-id',
  // The organization the caller acts in (@rawasi/nest-organizations): the tool acts there too.
  'x-organization-id',
] as const;

export function passedHeaders(
  headers: Record<string, string | string[] | undefined>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of PASSED_HEADERS) {
    const v = headers[name];
    const value = Array.isArray(v) ? v[0] : v;
    if (value) out[name] = value;
  }
  return out;
}
