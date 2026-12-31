import type { Paginated } from '@rawasi/shared';
import type { LoginDto, SignUpDto } from '../dto/login.dto';
import type { DeviceSessionDto, MeDto, SessionDto, SignUpStatusDto } from '../dto/session.dto';

export const AUTH_SERVICE = Symbol('AUTH_SERVICE');

export interface IAuthService {
  /** With two-step sign-in on, `code` is needed too (MFA_REQUIRED without it). */
  login(dto: LoginDto): Promise<SessionDto>;
  /** Whoever proved who they are another way (a passkey): a session for this device. */
  signInAs(userId: string, device: string | null): Promise<SessionDto>;
  /** A new account (`SIGN_UP=open`; with organizations, its own one too), signed in. */
  signUp(dto: SignUpDto): Promise<SessionDto>;
  /** Whether anyone may sign up, for the apps to show the way or not. */
  signUpStatus(): SignUpStatusDto;
  refresh(refreshToken: string): Promise<SessionDto>;
  logout(refreshToken: string): Promise<void>;
  me(userId: string): Promise<MeDto>;
  /** My signed-in devices, last used first; `currentId` is the one asking. */
  sessions(
    userId: string,
    currentId: string | null,
    page: { page: number; limit: number },
  ): Promise<Paginated<DeviceSessionDto>>;
  /** Signs one of my devices out, at once. */
  endSession(userId: string, sessionId: string): Promise<void>;
  /** Signs out every device of mine but this one. */
  endOtherSessions(userId: string, currentId: string | null): Promise<void>;
}
