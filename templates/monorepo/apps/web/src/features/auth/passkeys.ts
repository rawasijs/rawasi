import {
  startAuthentication,
  startRegistration,
  WebAuthnError,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import type { PasskeyAsked } from '@starter/api-types';
import { api } from '@/api/client';
import { thisDevice } from '@/lib/device';

const plain = (answer: object) => answer as Record<string, unknown>;

/** The device is asked who is holding it, and its answer opens a session. */
export async function signInWithPasskey() {
  const { id, options } = await api.auth.passkeys.ask();
  const response = await startAuthentication({
    optionsJSON: options as unknown as PublicKeyCredentialRequestOptionsJSON,
  });
  return api.auth.passkeys.signIn({ id, response: plain(response), device: thisDevice() });
}

/** The device makes a passkey, and its public half is kept. */
export async function addPasskey({ id, options }: PasskeyAsked, name: string) {
  const response = await startRegistration({
    optionsJSON: options as unknown as PublicKeyCredentialCreationOptionsJSON,
  });
  return api.auth.passkeys.add({ id, response: plain(response), name });
}

/** The person closed the device's question, or did not answer it in time: nothing is wrong. */
export const cancelled = (error: unknown): boolean =>
  error instanceof Error && (error.name === 'NotAllowedError' || error.name === 'AbortError');

/** The device has a passkey for this account already. */
export const alreadyHere = (error: unknown): boolean =>
  error instanceof WebAuthnError && error.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED';
