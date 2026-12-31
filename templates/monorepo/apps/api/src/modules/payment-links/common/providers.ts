import type { PaymentProvider } from '@rawasi/payments';
import { GATEWAY_NAMES, gatewayWith, type GatewayName } from '../../integrations/common/gateway';

/** The pretend gateway, for trying the whole way without an account: never in production. */
export const TEST_PROVIDER = 'test';
export const PROVIDER_NAMES = [...GATEWAY_NAMES, TEST_PROVIDER] as const;
export type ProviderName = (typeof PROVIDER_NAMES)[number];

export interface ProviderField {
  key: string;
  kind: 'text' | 'secret';
  required: boolean;
  fits?: (value: string) => boolean;
}
const secretKey: ProviderField = { key: 'secretKey', kind: 'secret', required: true };

/** What each asks for: the admin's form is drawn from it. */
export const PROVIDERS: Readonly<Record<ProviderName, readonly ProviderField[]>> = {
  moyasar: [secretKey, { key: 'webhookSecret', kind: 'secret', required: false }],
  tap: [secretKey],
  paytabs: [
    { key: 'profileId', kind: 'text', required: true, fits: (v) => /^\d+$/.test(v) },
    { key: 'serverKey', kind: 'secret', required: true },
  ],
  test: [],
};

export type ProviderValues = Record<string, string>;

export const isProvider = (name: string): name is ProviderName => name in PROVIDERS;

/** The fields a set of values lacks, or that cannot be what they should. */
export function problemsOf(
  name: ProviderName,
  values: ProviderValues,
): { field: string; message: string }[] {
  return PROVIDERS[name].flatMap((f) => {
    const value = values[f.key];
    if (!value) return f.required ? [{ field: f.key, message: 'This is needed' }] : [];
    const bad = value.length > 1000 || /[\r\n]/.test(value) || (f.fits && !f.fits(value));
    return bad ? [{ field: f.key, message: 'This does not look right' }] : [];
  });
}

export const keysOf = (v: ProviderValues) => ({
  secretKey: v.secretKey ?? v.serverKey,
  webhookSecret: v.webhookSecret,
  profileId: v.profileId,
});

/** A provider with its keys; `test` is the app's own. */
export const providerWith = (
  name: ProviderName,
  values: ProviderValues,
  test: PaymentProvider,
): PaymentProvider =>
  name === TEST_PROVIDER ? test : gatewayWith(name satisfies GatewayName, keysOf(values));
