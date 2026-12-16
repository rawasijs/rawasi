import { Inject, Injectable } from '@nestjs/common';
import { jwtVerify, SignJWT } from 'jose';
import type { AccessTokenVerifier, Principal } from '@rawasi/nest-auth';
import { CLOCK, type Clock } from '../../common/clock';
import { ENV, type Env } from '../../config/env';
import { AUTH_REPOSITORY, type IAuthRepository } from './interfaces/auth.repository.interface';

const ISSUER = 'app';

/** The signed-in device a request comes from (`principal.claims.sessionId`). */
export const sessionIdOf = (p: Principal): string | null =>
  typeof p.claims?.sessionId === 'string' ? p.claims.sessionId : null;

/**
 * Short-lived access tokens (HS256 JWT, subject = user id, `sid` = the session). Verifying reads
 * the user and the session again, so a deactivated person, a changed role or a session ended
 * from another device takes effect on the next request, not at expiry.
 */
@Injectable()
export class AccessTokens implements AccessTokenVerifier {
  private readonly key: Uint8Array;

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(AUTH_REPOSITORY) private readonly repo: IAuthRepository,
    @Inject(CLOCK) private readonly now: Clock,
  ) {
    this.key = new TextEncoder().encode(env.JWT_SECRET);
  }

  get ttlSeconds(): number {
    return this.env.ACCESS_TOKEN_MINUTES * 60;
  }

  sign(userId: string, sessionId: string): Promise<string> {
    const iat = Math.floor(this.now().getTime() / 1000);
    return new SignJWT({ sid: sessionId })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(userId)
      .setIssuer(ISSUER)
      .setIssuedAt(iat)
      .setExpirationTime(iat + this.ttlSeconds)
      .sign(this.key);
  }

  async verify(token: string): Promise<Principal | null> {
    let sub: string | undefined;
    let sid: unknown;
    try {
      const { payload } = await jwtVerify(token, this.key, {
        algorithms: ['HS256'],
        issuer: ISSUER,
        currentDate: this.now(),
      });
      sub = payload.sub;
      sid = payload.sid;
    } catch {
      return null;
    }
    if (!sub || typeof sid !== 'string') return null;
    const user = await this.repo.findSessionUser(sub, sid);
    if (!user) return null;
    return {
      type: 'user',
      id: user.id,
      userId: user.id,
      permissions: user.permissions,
      isAdmin: user.isAdmin,
      claims: { sessionId: sid },
    };
  }
}
