import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  All,
  Catch,
  Controller,
  HttpException,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
  UseFilters,
  type ArgumentsHost,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { CurrentPrincipal, SkipPermissionCheck, type Principal } from '@rawasi/nest-auth';
import { AllExceptionsFilter } from '@rawasi/nest-common';
import { handleMcpRequest } from '@rawasi/mcp';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ENV, type Env } from '../../config/env';
import { addresses, serverName } from './addresses';
import { answerJson } from './answer-json';
import { MAX_BATCH } from './connections.constants';
import { MCP_VERSION, mcpInstructions } from './mcp.instructions';
import { McpTools } from './mcp-tools';

/** A program without a token is told where to get one: that is how it opens the sign-in page. */
@Catch(HttpException)
export class McpSignInFilter extends AllExceptionsFilter {
  constructor(@Inject(ENV) private readonly env: Env) {
    super();
  }

  override catch(e: HttpException, host: ArgumentsHost): void {
    if (e.getStatus() === HttpStatus.UNAUTHORIZED.valueOf()) {
      const http = host.switchToHttp();
      const sent = http.getRequest<IncomingMessage>().headers.authorization !== undefined;
      http
        .getResponse<ServerResponse>()
        .setHeader(
          'WWW-Authenticate',
          `Bearer ${sent ? 'error="invalid_token", ' : ''}resource_metadata="${addresses(this.env).resourceMetadata}"`,
        );
    }
    super.catch(e, host);
  }
}

/**
 * The MCP server: the app as tools for Claude, ChatGPT, Gemini and any other program that speaks
 * MCP. Its tools are the API's own routes, called as the program.
 */
@ApiExcludeController()
@Controller('mcp')
@UseFilters(McpSignInFilter)
export class McpController {
  constructor(
    private readonly tools: McpTools,
    @Inject(ENV) private readonly env: Env,
  ) {}

  // A connection is all it asks: it gives nothing by itself, each tool's route checks its permission.
  @Post()
  @SkipPermissionCheck({ allowApiKeys: true })
  async handle(
    @Req() req: IncomingMessage & { body: unknown; ip?: string },
    @Res() res: ServerResponse,
    @CurrentPrincipal() me: Principal,
  ) {
    // A person's own session is for the app's pages, never handed to a program.
    if (me.type !== 'api-key')
      throw AppError.of(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.UNAUTHENTICATED,
        'Connect the program: a session is not a token for it',
      );
    if (Array.isArray(req.body) && req.body.length > MAX_BATCH) {
      const error = { code: -32600, message: `At most ${MAX_BATCH} requests together` };
      return answerJson(res, 400, { jsonrpc: '2.0', error, id: null });
    }
    await handleMcpRequest(req, res, req.body, {
      name: serverName(this.env),
      version: MCP_VERSION,
      instructions: mcpInstructions(this.env.APP_NAME),
      tools: this.tools.for(me),
      call: this.tools.callsOf(req, me),
    });
  }

  // Each request stands alone: no stream to open (GET), no session to close (DELETE).
  @All()
  @SkipPermissionCheck({ allowApiKeys: true })
  other(@Res() res: ServerResponse) {
    const error = { code: -32000, message: 'Method not allowed: send POST' };
    answerJson(res, 405, { jsonrpc: '2.0', error, id: null }, { Allow: 'POST' });
  }
}
