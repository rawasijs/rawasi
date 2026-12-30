import { Injectable } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import type { Principal } from '@rawasi/nest-auth';
import type { ApiTool, CallOptions, OpenApiDoc } from '@rawasi/mcp';
import { ApiTools } from '../../common/api-tools';
import { answersFile, isForPrograms, withRoutes } from './program-routes';

/** Never a tool: whole files in and out. */
const EXCLUDED = [/\/spreadsheets(\/|$)/, /\/export$/];

interface Caller {
  headers: Record<string, string | string[] | undefined>;
  ip?: string;
}

/**
 * The MCP server's tools: the API's routes a program may call, those its connection opens. Each
 * runs over HTTP with the program's own token, in the organization its connection belongs to.
 */
@Injectable()
export class McpTools extends ApiTools {
  constructor(http: HttpAdapterHost) {
    super(http, EXCLUDED);
  }

  override load(document: OpenApiDoc): void {
    super.load(withRoutes(document, (op) => isForPrograms(op) && !answersFile(op)));
  }

  for(me: Principal): ApiTool[] {
    const held = new Set(me.permissions ?? []);
    return this.visible((key) => held.has(key));
  }

  callsOf({ headers, ip }: Caller, me: Principal): CallOptions {
    const as = this.callAs(headers);
    if (!as) throw new Error('The API is not listening');
    // Where its connection belongs, whatever the program itself sent.
    const { 'x-organization-id': _sent, ...own } = as.headers;
    const organizationId = me.claims?.organizationId;
    return {
      ...as,
      headers: {
        ...own,
        ...(typeof organizationId === 'string' ? { 'x-organization-id': organizationId } : {}),
        // The rate limits count each program's calls by its own address, not all of them by ours.
        ...(ip ? { 'x-forwarded-for': ip } : {}),
      },
    };
  }
}
