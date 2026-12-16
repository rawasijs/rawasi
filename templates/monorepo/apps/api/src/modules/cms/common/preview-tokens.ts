import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { jwtVerify, SignJWT } from 'jose';
import { CLOCK, type Clock } from '../../../common/clock';
import { ENV, type Env } from '../../../config/env';
import { PREVIEW_MINUTES } from './cms.constants';

const ISSUER = 'cms-preview';

export type PreviewKind = 'page' | 'post';

/**
 * Links that show a draft on the site to whoever holds them, for an hour: a JWT on a key of its
 * own (derived from JWT_SECRET), so it is never an access token and an access token never one.
 */
@Injectable()
export class PreviewTokens {
  private readonly key: Uint8Array;

  constructor(
    @Inject(ENV) env: Env,
    @Inject(CLOCK) private readonly now: Clock,
  ) {
    this.key = createHash('sha256').update(`${ISSUER}\n`).update(env.JWT_SECRET).digest();
  }

  async sign(kind: PreviewKind, id: string): Promise<{ token: string; expiresAt: Date }> {
    const iat = Math.floor(this.now().getTime() / 1000);
    const exp = iat + PREVIEW_MINUTES * 60;
    const token = await new SignJWT({ kind })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(id)
      .setIssuer(ISSUER)
      .setIssuedAt(iat)
      .setExpirationTime(exp)
      .sign(this.key);
    return { token, expiresAt: new Date(exp * 1000) };
  }

  /** What the link shows, or null when it is wrong or expired. */
  async verify(token: string): Promise<{ kind: PreviewKind; id: string } | null> {
    try {
      const { payload } = await jwtVerify(token, this.key, {
        algorithms: ['HS256'],
        issuer: ISSUER,
        currentDate: this.now(),
      });
      const kind = payload.kind;
      if ((kind !== 'page' && kind !== 'post') || !payload.sub) return null;
      return { kind, id: payload.sub };
    } catch {
      return null;
    }
  }
}
