import {
  HyperPay,
  Tabby,
  Tamara,
  type PaymentProvider,
  type PaymentReference,
} from '@rawasi/payments';
import {
  GATEWAY_NAMES,
  gatewayWith,
  hintsOf,
  isTestKey,
  type GatewayHints,
} from '../../integrations/common/gateway';

/** The pretend gateway, for trying the whole way without an account: never in production. */
export const TEST_PROVIDER = 'test';
/** Those that split what is asked for: each is on by itself, beside the gateway in use. */
export const SPLIT_NAMES = ['tabby', 'tamara'] as const;
export type SplitName = (typeof SPLIT_NAMES)[number];
export const PROVIDER_NAMES = [
  ...GATEWAY_NAMES,
  'hyperpay',
  ...SPLIT_NAMES,
  TEST_PROVIDER,
] as const;
export type ProviderName = (typeof PROVIDER_NAMES)[number];

export const FIELD_KINDS = ['text', 'secret', 'choice'] as const;
export type FieldKind = (typeof FIELD_KINDS)[number];
export interface ProviderField {
  key: string;
  kind: FieldKind;
  required: boolean;
  /** What a `choice` is chosen from; the first until one is. */
  choices?: readonly string[];
  fits?: (value: string) => boolean;
}
const secret = (key: string, required = true): ProviderField => ({ key, kind: 'secret', required });
const mode: ProviderField = {
  ...{ key: 'mode', kind: 'choice', required: true },
  choices: ['live', 'test'],
};
const entity = (key: string): ProviderField => ({
  ...{ key, kind: 'text', required: false },
  fits: (v) => /^[0-9a-f]{32}$/i.test(v),
});

/** What each asks for: the admin's form is drawn from it. */
export const PROVIDERS: Readonly<Record<ProviderName, readonly ProviderField[]>> = {
  moyasar: [secret('secretKey'), secret('webhookSecret', false)],
  tap: [secret('secretKey')],
  paytabs: [
    { key: 'profileId', kind: 'text', required: true, fits: (v) => /^\d+$/.test(v) },
    secret('serverKey'),
  ],
  hyperpay: [
    secret('accessToken'),
    entity('madaEntity'),
    entity('cardEntity'),
    { ...secret('webhookKey', false), fits: (v) => /^[0-9a-f]{64}$/i.test(v) },
    mode,
  ],
  tabby: [
    secret('secretKey'),
    { key: 'merchantCode', kind: 'text', required: true },
    { key: 'category', kind: 'text', required: true },
    secret('webhookSecret', false),
  ],
  tamara: [secret('apiToken'), secret('notificationToken', false), mode],
  test: [],
};

export type ProviderValues = Record<string, string>;

export const isProvider = (name: string): name is ProviderName => Object.hasOwn(PROVIDERS, name);
export const isSplit = (name: string): name is SplitName =>
  (SPLIT_NAMES as readonly string[]).includes(name);

/** The fields a set of values lacks, or that cannot be what they should. */
export function problemsOf(
  name: ProviderName,
  values: ProviderValues,
): { field: string; message: string }[] {
  const problems = PROVIDERS[name].flatMap((f) => {
    const value = values[f.key];
    if (!value) return f.required ? [{ field: f.key, message: 'This is needed' }] : [];
    const bad =
      value.length > 1000 ||
      /[\r\n]/.test(value) ||
      (f.choices && !f.choices.includes(value)) ||
      (f.fits && !f.fits(value));
    return bad ? [{ field: f.key, message: 'This does not look right' }] : [];
  });
  // HyperPay gives one for mada and one for Visa and Mastercard: either will do.
  if (name === 'hyperpay' && !values.madaEntity && !values.cardEntity)
    problems.push({ field: 'madaEntity', message: 'One of the two is needed' });
  return problems;
}

const keysOf = (v: ProviderValues) => ({
  secretKey: v.secretKey ?? v.serverKey,
  webhookSecret: v.webhookSecret,
  profileId: v.profileId,
});

/** What is known of a provider from its keys alone, before it is tried. */
export function providerHints(name: ProviderName, v: ProviderValues): GatewayHints {
  const test = v.mode === 'test';
  switch (name) {
    case 'hyperpay':
      return { testKeys: test, unheard: !v.webhookKey };
    case 'tabby':
      return { testKeys: isTestKey(v.secretKey), unheard: !v.webhookSecret };
    case 'tamara':
      return { testKeys: test, unheard: !v.notificationToken };
    case TEST_PROVIDER:
      return { testKeys: true, unheard: false };
    default:
      return hintsOf(name, keysOf(v));
  }
}

/** What each of its keys is tried with: HyperPay has one for each kind of card. */
export const triedWith = (
  name: ProviderName,
  v: ProviderValues,
): (PaymentReference | undefined)[] =>
  name === 'hyperpay' ? waysOf(name, v).map((method) => ({ method })) : [undefined];

/** A provider with its keys; `test` is the app's own. */
export function providerWith(
  name: ProviderName,
  v: ProviderValues,
  test: PaymentProvider,
): PaymentProvider {
  switch (name) {
    case TEST_PROVIDER:
      return test;
    case 'hyperpay':
      return new HyperPay({
        accessToken: v.accessToken ?? '',
        entities: {
          ...(v.madaEntity ? { mada: v.madaEntity } : {}),
          ...(v.cardEntity ? { card: v.cardEntity } : {}),
        },
        ...(v.webhookKey ? { webhookKey: v.webhookKey } : {}),
        test: v.mode === 'test',
      });
    case 'tabby':
      return new Tabby({
        ...{ secretKey: v.secretKey ?? '', merchantCode: v.merchantCode ?? '' },
        ...(v.webhookSecret ? { webhookSecret: v.webhookSecret } : {}),
      });
    case 'tamara':
      return new Tamara({
        apiToken: v.apiToken ?? '',
        ...(v.notificationToken ? { notificationToken: v.notificationToken } : {}),
        test: v.mode === 'test',
      });
    default:
      return gatewayWith(name, keysOf(v));
  }
}

/**
 * How a payer may pay: `online` is a gateway's own page, with whatever it offers; `mada` and `card`
 * are HyperPay's, which takes each by itself; the others split it.
 */
export const PAY_WAYS = ['online', 'mada', 'card', ...SPLIT_NAMES] as const;
export type PayWay = (typeof PAY_WAYS)[number];

export function waysOf(name: ProviderName, v: ProviderValues): PayWay[] {
  if (isSplit(name)) return [name];
  if (name !== 'hyperpay') return ['online'];
  return [
    ...(v.madaEntity ? (['mada'] as const) : []),
    ...(v.cardEntity ? (['card'] as const) : []),
  ];
}

/** What a way needs of its payer that others do not. */
export const PAYER_DETAILS = ['email', 'phone', 'city', 'street', 'postcode'] as const;
export type PayerDetail = (typeof PAYER_DETAILS)[number];
const NEEDS: Partial<Record<PayWay, readonly PayerDetail[]>> = {
  tabby: PAYER_DETAILS,
  tamara: ['phone'],
};
export const needsOf = (way: PayWay): readonly PayerDetail[] => NEEDS[way] ?? [];
