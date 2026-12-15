import type { MeDto, SessionDto } from '../dto/session.dto';

export const AUTH_SERVICE = Symbol('AUTH_SERVICE');

export interface IAuthService {
  login(email: string, password: string): Promise<SessionDto>;
  refresh(refreshToken: string): Promise<SessionDto>;
  logout(refreshToken: string): Promise<void>;
  me(userId: string): Promise<MeDto>;
}
