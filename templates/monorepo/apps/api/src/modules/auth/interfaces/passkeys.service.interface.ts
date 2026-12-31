import type {
  AddPasskeyDto,
  PasskeyAskedDto,
  PasskeyDto,
  PasskeySignInDto,
} from '../dto/passkey.dto';
import type { SessionDto } from '../dto/session.dto';

export const PASSKEYS_SERVICE = Symbol('PASSKEYS_SERVICE');

export interface IPasskeysService {
  list(userId: string): Promise<PasskeyDto[]>;
  /** What the device is asked to make one: the password first, so a borrowed screen adds none. */
  start(userId: string, password: string): Promise<PasskeyAskedDto>;
  add(userId: string, dto: AddPasskeyDto): Promise<PasskeyDto>;
  remove(userId: string, id: string): Promise<void>;
  /** What the device is asked to sign, whoever is at it. */
  ask(): Promise<PasskeyAskedDto>;
  /** The device checks its person (finger, face, lock): it stands for the password and the code. */
  signIn(dto: PasskeySignInDto): Promise<SessionDto>;
}
