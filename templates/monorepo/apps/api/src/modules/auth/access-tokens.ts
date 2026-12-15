import { Inject, Injectable } from '@nestjs/common';
import { jwtVerify, SignJWT } from 'jose';
import type { AccessTokenVerifier, Principal } from '@rawasi/nest-auth';
import { CLOCK, type Clock } from '../../common/clock';
import { ENV, type Env } from '../../config/env';
import { AUTH_REPOSITORY, type IAuthRepository } from './interfaces/auth.repository.interface';

const ISSUER = 'app';

/**
 * Short-lived access tokens (HS256 JWT, subject = user id). Verifying reads the user again, so
 * a deactivated person or a changed role takes effect on the next request, not at expiry.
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

  sign(userId: string): Promise<string> {
    const iat = Math.floor(this.now().getTime() / 1000);
    return new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(userId)
      .setIssuer(ISSUER)
      .setIssuedAt(iat)
      .setExpirationTime(iat + this.ttlSeconds)
      .sign(this.key);
  }

  async verify(token: string): Promise<Principal | null> {
    let sub: string | undefined;
    try {
      const { payload } = await jwtVerify(token, this.key, {
        algorithms: ['HS256'],
        issuer: ISSUER,
        currentDate: this.now(),
      });
      sub = payload.sub;
    } catch {
      return null;
    }
    if (!sub) return null;
    const user = await this.repo.findSessionUser(sub);
    if (!user) return null;
    return {
      type: 'user',
      id: user.id,
      userId: user.id,
      permissions: user.permissions,
      isAdmin: user.isAdmin,
    };
  }
}
