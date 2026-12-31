import { randomUUID } from 'node:crypto';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { hashToken, verifyPassword } from '@rawasi/server';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransport,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ENV, type Env } from '../../config/env';
import type {
  AddPasskeyDto,
  PasskeyAskedDto,
  PasskeyDto,
  PasskeySignInDto,
} from './dto/passkey.dto';
import type { SessionDto } from './dto/session.dto';
import { AUTH_SERVICE, type IAuthService } from './interfaces/auth.service.interface';
import {
  PASSKEYS_REPOSITORY,
  type IPasskeysRepository,
  type PasskeyRow,
} from './interfaces/passkeys.repository.interface';
import type { IPasskeysService } from './interfaces/passkeys.service.interface';

/** How long a person has to answer their device. */
export const ANSWER_MS = 5 * 60_000;
export const PASSKEYS_MAX = 20;

/** 401 where it signs in; 400 for someone signed in already, whose session is not over. */
const refused = (status: HttpStatus) =>
  AppError.of(
    status,
    ERROR_CODES.PASSKEY_REFUSED,
    'This passkey was not accepted: try again, or sign in with your password',
  );
const bytes = (text: string) => new Uint8Array(Buffer.from(text, 'base64url'));

/**
 * Signing in with a fingerprint, a face or the device's lock (WebAuthn). A passkey is bound to the web
 * app's address (APP_URL), so a page that looks like it gets nothing, and only its public half is kept.
 */
@Injectable()
export class PasskeysService implements IPasskeysService {
  private readonly logger = new Logger(PasskeysService.name);
  /** Where a passkey works: the web app's host and nowhere else. */
  private readonly site: { origin: string; id: string };

  constructor(
    @Inject(PASSKEYS_REPOSITORY) private readonly repo: IPasskeysRepository,
    @Inject(AUTH_SERVICE) private readonly auth: IAuthService,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
  ) {
    const { origin, hostname } = new URL(env.APP_URL);
    this.site = { origin, id: hostname };
  }

  async list(userId: string): Promise<PasskeyDto[]> {
    return (await this.repo.of(userId)).map(shown);
  }

  async start(userId: string, password: string): Promise<PasskeyAskedDto> {
    const owner = await this.repo.owner(userId);
    if (!owner || !(await verifyPassword(password, owner.passwordHash)))
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.CURRENT_PASSWORD_WRONG,
        'Your password is wrong',
        { field: 'password' },
      );
    const kept = await this.repo.of(userId);
    if (kept.length >= PASSKEYS_MAX)
      throw AppError.conflict(ERROR_CODES.PASSKEY_LIMIT, 'Remove one you no longer use first');
    const options = await generateRegistrationOptions({
      ...{ rpName: this.env.APP_NAME, rpID: this.site.id },
      ...{ userName: owner.email, userDisplayName: owner.name },
      userID: new Uint8Array(Buffer.from(userId)),
      attestationType: 'none',
      // One it has already is not made again.
      excludeCredentials: kept.map((p) => ({
        id: p.credentialId,
        transports: p.transports as AuthenticatorTransport[],
      })),
      // Found by the device itself, with no email typed; and it always checks who is holding it.
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    });
    return this.asked(options, userId);
  }

  async add(userId: string, dto: AddPasskeyDto): Promise<PasskeyDto> {
    const challenge = await this.repo.answer(dto.id, userId, this.now());
    if (!challenge) throw refused(HttpStatus.BAD_REQUEST);
    const { registrationInfo } = await this.verified(HttpStatus.BAD_REQUEST, () =>
      verifyRegistrationResponse({
        response: dto.response as unknown as RegistrationResponseJSON,
        ...{ expectedChallenge: challenge, requireUserVerification: true },
        ...{ expectedOrigin: this.site.origin, expectedRPID: this.site.id },
      }),
    );
    if (!registrationInfo) throw refused(HttpStatus.BAD_REQUEST);
    const { credential } = registrationInfo;
    const made = await this.repo.add({
      ...{ userId, name: dto.name, credentialId: credential.id },
      credentialHash: hashToken(credential.id),
      publicKey: Buffer.from(credential.publicKey).toString('base64url'),
      ...{ counter: credential.counter, transports: credential.transports ?? [] },
    });
    if (!made) throw refused(HttpStatus.BAD_REQUEST);
    return shown(made);
  }

  async remove(userId: string, id: string): Promise<void> {
    if (!(await this.repo.remove(userId, id)))
      throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'No such passkey');
  }

  async ask(): Promise<PasskeyAskedDto> {
    // No list of credentials: whether an email has an account here is not to be learned.
    const options = await generateAuthenticationOptions({
      ...{ rpID: this.site.id, userVerification: 'required' },
    });
    return this.asked(options, null);
  }

  async signIn(dto: PasskeySignInDto): Promise<SessionDto> {
    const challenge = await this.repo.answer(dto.id, null, this.now());
    const id = dto.response.id;
    const passkey =
      challenge && typeof id === 'string' ? await this.repo.byCredential(hashToken(id)) : null;
    if (!challenge || !passkey) throw refused(HttpStatus.UNAUTHORIZED);
    const { authenticationInfo } = await this.verified(HttpStatus.UNAUTHORIZED, () =>
      verifyAuthenticationResponse({
        response: dto.response as unknown as AuthenticationResponseJSON,
        ...{ expectedChallenge: challenge, requireUserVerification: true },
        ...{ expectedOrigin: this.site.origin, expectedRPID: this.site.id },
        credential: {
          ...{ id: passkey.credentialId, publicKey: bytes(passkey.publicKey) },
          counter: passkey.counter,
        },
      }),
    );
    await this.repo.used(passkey.id, authenticationInfo.newCounter, this.now());
    return this.auth.signInAs(passkey.userId, dto.device ?? null);
  }

  private async asked(
    options: { challenge: string },
    userId: string | null,
  ): Promise<PasskeyAskedDto> {
    const id = randomUUID();
    const now = this.now();
    await this.repo.ask(
      { id, challenge: options.challenge, userId, expiresAt: new Date(now.getTime() + ANSWER_MS) },
      now,
    );
    return { id, options: { ...options, timeout: ANSWER_MS } };
  }

  /** What is not right throws there, or says it is not verified: either way it is refused. */
  private async verified<T extends { verified: boolean }>(
    status: HttpStatus,
    verify: () => Promise<T>,
  ): Promise<T> {
    let result: T;
    try {
      result = await verify();
    } catch (e) {
      this.logger.warn(`A passkey was refused: ${e instanceof Error ? e.message : String(e)}`);
      throw refused(status);
    }
    if (!result.verified) throw refused(status);
    return result;
  }
}

const shown = (p: PasskeyRow): PasskeyDto => ({
  ...{ id: p.id, name: p.name, createdAt: p.createdAt, lastUsedAt: p.lastUsedAt },
});
