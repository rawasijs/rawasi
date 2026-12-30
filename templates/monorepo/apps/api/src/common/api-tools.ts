import type { AddressInfo } from 'node:net';
import type { HttpAdapterHost } from '@nestjs/core';
import {
  passedHeaders,
  toolsFromOpenApi,
  visibleTools,
  type ApiTool,
  type CallOptions,
  type OpenApiDoc,
} from '@rawasi/mcp';

type Headers = Record<string, string | string[] | undefined>;

/**
 * The API's own routes as tools for a model: every one that names its permission
 * (`@RequirePermissions`), read from the API's document at start (`configureApp`). Each call goes
 * over HTTP to this API as whoever sent these headers, so the route's guards, validation and
 * activity log apply as for any other call.
 */
export abstract class ApiTools {
  private tools: ApiTool[] = [];

  protected constructor(
    private readonly http: HttpAdapterHost,
    /** The routes never offered: patterns of their paths. */
    private readonly excluded: readonly RegExp[],
  ) {}

  load(document: OpenApiDoc): void {
    this.tools = toolsFromOpenApi(document, { exclude: [...this.excluded] }).tools;
  }

  /** The tools whose permissions are held. */
  visible(can: (key: string) => boolean): ApiTool[] {
    return visibleTools(this.tools, can);
  }

  /** How a tool's route is called, as whoever sent these headers; null while nothing listens. */
  protected callAs(headers: Headers): CallOptions | null {
    const server = this.http.httpAdapter.getHttpServer() as { address(): AddressInfo | null };
    const at = server.address();
    if (!at || typeof at === 'string') return null;
    // Listening on every address: this machine's own. On one (HOST): that one.
    const host = ['::', '0.0.0.0'].includes(at.address) ? '127.0.0.1' : at.address;
    return {
      baseUrl: `http://${host.includes(':') ? `[${host}]` : host}:${at.port}`,
      headers: passedHeaders(headers),
    };
  }
}
