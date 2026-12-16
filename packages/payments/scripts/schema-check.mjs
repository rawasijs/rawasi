// Checks the bodies this package sends against each gateway's own published API schema: Tabby's
// openapi.yaml, and the OpenAPI that Tamara's, Tap's and Geidea's reference pages carry (Tap's
// kept-card token and renewal charge too). Every
// body must validate, and every field in it must be one the schema declares (a misspelled name
// would pass a schema that allows extra fields, and the gateway would ignore it).
//
// No gateway is called: the drivers run against stand-ins, and only the schemas are fetched, from
// the gateways' documentation. Run after a build:
//   pnpm --filter @rawasi/payments build && pnpm --filter @rawasi/payments schema-check
import Ajv from 'ajv';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import YAML from 'yaml';
import { Geidea, Tabby, Tamara, Tap } from '../dist/index.js';

const SCHEMAS = {
  tabby: 'https://docs.tabby.ai/openapi.yaml',
  tamaraCheckout: 'https://docs.tamara.co/reference/createcheckoutsession.md',
  tamaraRefund: 'https://docs.tamara.co/reference/simplifiedrefund.md',
  tamaraCancel: 'https://docs.tamara.co/reference/cancelorder.md',
  tapCharge: 'https://developers.tap.company/reference/create-a-charge.md',
  tapRefund: 'https://developers.tap.company/reference/create-a-refund.md',
  tapSavedCardToken: 'https://developers.tap.company/reference/create-a-token-from-saved-card.md',
  geideaSession: 'https://docs.geidea.net/reference/create-session-v2-1.md',
  geideaRefund: 'https://docs.geidea.net/reference/refund-1-1.md',
};

// The fullest payment, and the smallest every driver accepts.
const FULL = {
  amount: 22_450,
  orderReference: 'INV-1001',
  description: 'Order 1001',
  returnUrl: 'https://shop.example/orders/1001/paid',
  cancelUrl: 'https://shop.example/cart',
  webhookUrl: 'https://shop.example/webhooks/pay',
  locale: 'ar',
  vatAmount: 2_928,
  shippingAmount: 1_500,
  customer: {
    givenName: 'Noura',
    surname: 'Alqahtani',
    email: 'noura@example.com',
    phone: '0551234567',
  },
  billing: {
    street1: 'King Fahd Road',
    street2: 'Unit 4',
    city: 'Riyadh',
    state: 'Riyadh',
    country: 'SA',
    postcode: '12211',
  },
  shipping: {
    street1: 'King Fahd Road',
    street2: 'Unit 4',
    city: 'Riyadh',
    state: 'Riyadh',
    country: 'SA',
    postcode: '12211',
  },
  items: [
    {
      reference: 'SKU-1',
      name: 'Kettle',
      quantity: 2,
      unitAmount: 10_475,
      category: 'Home',
      url: 'https://shop.example/p/1',
      imageUrl: 'https://shop.example/p/1.png',
    },
  ],
  history: {
    registeredAt: '2025-03-01T09:00:00Z',
    paidOrders: 4,
    firstPaidAt: '2025-03-02T09:00:00Z',
    lastPaidAt: '2026-11-02T08:00:00Z',
  },
};
const SMALLEST = {
  amount: 22_450,
  orderReference: 'INV-1',
  returnUrl: 'https://shop.example/r',
  webhookUrl: 'https://shop.example/w',
  customer: {
    givenName: 'Noura',
    surname: 'Alqahtani',
    email: 'n@example.com',
    phone: '0551234567',
  },
  shipping: { street1: 'King Fahd Road', city: 'Riyadh', postcode: '12211' },
  items: [{ reference: 'S', name: 'K', quantity: 1, unitAmount: 22_450, category: 'Home' }],
  history: { registeredAt: '2025-03-01T09:00:00Z', paidOrders: 0 },
};

async function download(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.text();
}

/** The OpenAPI document a readme.io reference page carries. */
function embedded(page) {
  const i = page.indexOf('# OpenAPI definition');
  const j = page.indexOf('```json', i);
  const k = page.indexOf('\n```', j + 7);
  if (i < 0 || j < 0 || k < 0) throw new Error('the page carries no OpenAPI definition');
  return JSON.parse(page.slice(j + 7, k));
}

const JSON_TYPES = new Set(['string', 'number', 'integer', 'boolean', 'object', 'array', 'null']);
/** Some pages write types JSON Schema does not have (`float`): read them as numbers. */
function sanitize(node) {
  if (Array.isArray(node)) return node.forEach(sanitize);
  if (!node || typeof node !== 'object') return;
  if (typeof node.type === 'string' && !JSON_TYPES.has(node.type)) {
    if (['float', 'double', 'decimal'].includes(node.type)) node.type = 'number';
    else delete node.type;
  }
  for (const value of Object.values(node)) sanitize(value);
}

const pointer = (path) => path.replace(/~/g, '~0').replace(/\//g, '~1');

function resolve(doc, node, depth = 0) {
  if (!node?.$ref || depth > 20) return node;
  let target = doc;
  for (const part of node.$ref.replace(/^#\//, '').split('/')) {
    target = target?.[part.replace(/~1/g, '/').replace(/~0/g, '~')];
  }
  return resolve(doc, target, depth + 1);
}

function declared(doc, schema) {
  schema = resolve(doc, schema);
  if (!schema || typeof schema !== 'object') return null;
  let out = schema.properties ? { ...schema.properties } : null;
  for (const key of ['allOf', 'oneOf', 'anyOf']) {
    for (const branch of schema[key] ?? []) {
      const more = declared(doc, branch);
      if (more) out = { ...(out ?? {}), ...more };
    }
  }
  return out;
}

function undeclared(doc, schema, value, at = '') {
  schema = resolve(doc, schema);
  if (Array.isArray(value)) {
    return value.flatMap((item, i) =>
      undeclared(doc, resolve(doc, schema?.items), item, `${at}[${i}]`),
    );
  }
  const known = value && typeof value === 'object' ? declared(doc, schema) : null;
  if (!known) return [];
  return Object.entries(value).flatMap(([key, inner]) =>
    key in known ? undeclared(doc, known[key], inner, `${at}.${key}`) : [`${at}.${key}`],
  );
}

/** A checker for one schema document: validate, then look for undeclared fields. */
function checker(doc, path, AjvClass = Ajv) {
  sanitize(doc);
  const ajv = new AjvClass({ strict: false, allErrors: true, logger: false });
  addFormats(ajv);
  ajv.addSchema(doc, 'doc.json');
  const ref = `doc.json#/paths/${pointer(path)}/post/requestBody/content/application~1json/schema`;
  const validate = ajv.compile({ $ref: ref });
  const schema = doc.paths[path].post.requestBody.content['application/json'].schema;
  return (body) => [
    ...(validate(body)
      ? []
      : validate.errors.map((e) => `${e.instancePath || '(root)'} ${e.message}`)),
    ...undeclared(doc, schema, body).map((field) => `${field} is not in the schema`),
  ];
}

/** A stand-in gateway: answers by route, keeps the JSON bodies it was sent. */
function standIn(routes) {
  const sent = new Map();
  const fetchImpl = async (url, init = {}) => {
    const key = `${init.method ?? 'GET'} ${new URL(url).pathname}`;
    if (init.body) sent.set(key, JSON.parse(init.body));
    const route = routes.find(([pattern]) => new RegExp(`^${pattern}$`).test(key));
    if (!route) throw new Error(`no stand-in answer for ${key}`);
    const answer = typeof route[1] === 'function' ? route[1]() : route[1];
    return new Response(JSON.stringify(answer), { status: 200 });
  };
  return { fetch: fetchImpl, sent };
}

async function tabbyBodies(input) {
  let status = 'AUTHORIZED';
  const payment = () => ({ id: 'pay-1', status, amount: '224.50', currency: 'SAR', refunds: [] });
  const s = standIn([
    [
      'POST /api/v2/checkout',
      {
        status: 'created',
        payment: { id: 'pay-1' },
        configuration: {
          available_products: { installments: [{ web_url: 'https://checkout.tabby.sa/x' }] },
        },
      },
    ],
    ['GET /api/v2/payments/pay-1', payment],
    ['POST /api/v2/payments/pay-1/captures', () => ((status = 'CLOSED'), payment())],
    ['POST /api/v2/payments/pay-1/refunds', payment],
  ]);
  const tabby = new Tabby({ secretKey: 'sk', merchantCode: 'mc', fetch: s.fetch });
  await tabby.createPayment(input);
  await tabby.lookup('pay-1');
  await tabby.refund({ reference: { paymentId: 'pay-1' }, amount: 5_000, refundReference: 'RF-1' });
  return s.sent;
}

async function tamaraBodies(input) {
  const order = (status, captured) => ({
    order_id: 'o',
    status,
    total_amount: { amount: 224.5, currency: 'SAR' },
    captured_amount: { amount: captured, currency: 'SAR' },
  });
  const s = standIn([
    [
      'POST /checkout',
      { order_id: 'o', checkout_url: 'https://checkout.tamara.co/c', status: 'new' },
    ],
    ['GET /orders/captured', order('fully_captured', 224.5)],
    ['GET /orders/authorised', order('authorised', 0)],
    ['POST /payments/simplified-refund/captured', { refund_id: 'r' }],
    ['POST /orders/authorised/cancel', { cancel_id: 'c' }],
  ]);
  const tamara = new Tamara({ apiToken: 't', fetch: s.fetch });
  await tamara.createPayment(input);
  await tamara.refund({
    reference: { orderId: 'captured' },
    amount: 5_000,
    refundReference: 'RF-1',
  });
  await tamara.refund({
    reference: { orderId: 'authorised' },
    amount: 5_000,
    refundReference: 'RF-2',
  });
  return s.sent;
}

async function tapBodies(input) {
  const s = standIn([
    [
      'POST /v2/charges',
      { id: 'chg_1', status: 'INITIATED', transaction: { url: 'https://checkout.tap.company/x' } },
    ],
    ['POST /v2/refunds', { id: 're_1', status: 'REFUNDED' }],
  ]);
  const tap = new Tap({ secretKey: 'sk', fetch: s.fetch });
  await tap.createPayment(input);
  await tap.refund({ reference: { chargeId: 'chg_1' }, amount: 5_000, refundReference: 'RF-1' });
  return s.sent;
}

/** The first charge, keeping the card for later. */
async function tapKeepingBodies(input) {
  const s = standIn([
    [
      'POST /v2/charges',
      { id: 'chg_1', status: 'INITIATED', transaction: { url: 'https://checkout.tap.company/x' } },
    ],
  ]);
  await new Tap({ secretKey: 'sk', fetch: s.fetch }).createPayment({ ...input, saveCard: true });
  return s.sent;
}

/** A renewal: a token from the kept card, then the merchant-initiated charge. */
async function tapRenewalBodies(input) {
  const s = standIn([
    ['POST /v2/tokens', { id: 'tok_1', status: 'ACTIVE' }],
    ['POST /v2/charges', { id: 'chg_2', status: 'CAPTURED', amount: 224.5, currency: 'SAR' }],
  ]);
  await new Tap({ secretKey: 'sk', fetch: s.fetch }).chargeSavedCard({
    card: {
      provider: 'tap',
      reference: { customerId: 'cus_1', cardId: 'card_1', agreementId: 'payment_agreement_1' },
    },
    amount: input.amount,
    chargeReference: `${input.orderReference}-R1`,
    description: input.description,
    returnUrl: input.returnUrl,
    customer: input.customer,
  });
  return s.sent;
}

async function geideaBodies(input) {
  const s = standIn([
    [
      'POST /payment-intent/api/v2/direct/session',
      { session: { id: 'ses-1' }, responseCode: '000' },
    ],
    ['POST /pgw/api/v2/direct/refund', { responseCode: '000' }],
  ]);
  const geidea = new Geidea({
    publicKey: 'pk',
    apiPassword: 'pw',
    now: () => new Date('2026-12-16T13:05:09Z'),
    fetch: s.fetch,
  });
  await geidea.createPayment(input);
  await geidea.refund({
    reference: { orderId: 'ord-9', callbackUrl: 'https://shop.example/w' },
    amount: 5_000,
    refundReference: 'RF-1',
  });
  return s.sent;
}

const pages = Object.fromEntries(
  await Promise.all(
    Object.entries(SCHEMAS).map(async ([name, url]) => [name, await download(url)]),
  ),
);
const checks = [
  [
    'Tabby checkout',
    checker(YAML.parse(pages.tabby), '/api/v2/checkout', Ajv2020),
    tabbyBodies,
    'POST /api/v2/checkout',
  ],
  [
    'Tabby capture',
    checker(YAML.parse(pages.tabby), '/api/v2/payments/{id}/captures', Ajv2020),
    tabbyBodies,
    'POST /api/v2/payments/pay-1/captures',
  ],
  [
    'Tabby refund',
    checker(YAML.parse(pages.tabby), '/api/v2/payments/{id}/refunds', Ajv2020),
    tabbyBodies,
    'POST /api/v2/payments/pay-1/refunds',
  ],
  [
    'Tamara checkout',
    checker(embedded(pages.tamaraCheckout), '/checkout'),
    tamaraBodies,
    'POST /checkout',
  ],
  [
    'Tamara refund',
    checker(embedded(pages.tamaraRefund), '/payments/simplified-refund/{order_id}'),
    tamaraBodies,
    'POST /payments/simplified-refund/captured',
  ],
  [
    'Tamara cancel',
    checker(embedded(pages.tamaraCancel), '/orders/{order_id}/cancel'),
    tamaraBodies,
    'POST /orders/authorised/cancel',
  ],
  ['Tap charge', checker(embedded(pages.tapCharge), '/'), tapBodies, 'POST /v2/charges'],
  ['Tap refund', checker(embedded(pages.tapRefund), '/'), tapBodies, 'POST /v2/refunds'],
  [
    'Tap charge keeping the card',
    checker(embedded(pages.tapCharge), '/'),
    tapKeepingBodies,
    'POST /v2/charges',
  ],
  [
    'Tap token from a kept card',
    checker(embedded(pages.tapSavedCardToken), '/'),
    tapRenewalBodies,
    'POST /v2/tokens',
  ],
  [
    'Tap renewal charge',
    checker(embedded(pages.tapCharge), '/'),
    tapRenewalBodies,
    'POST /v2/charges',
  ],
  [
    'Geidea session',
    checker(embedded(pages.geideaSession), '/payment-intent/api/v2/direct/session'),
    geideaBodies,
    'POST /payment-intent/api/v2/direct/session',
  ],
  [
    'Geidea refund',
    checker(embedded(pages.geideaRefund), '/pgw/api/v2/direct/refund'),
    geideaBodies,
    'POST /pgw/api/v2/direct/refund',
  ],
];

let failed = 0;
for (const [inputName, input] of [
  ['fullest', FULL],
  ['smallest', SMALLEST],
]) {
  for (const [name, check, bodies, key] of checks) {
    const body = (await bodies(input)).get(key);
    const problems = body ? check(body) : ['nothing was sent'];
    failed += problems.length > 0 ? 1 : 0;
    process.stdout.write(`${problems.length ? 'FAIL' : 'ok  '} ${name} (${inputName} payment)\n`);
    for (const problem of problems) process.stdout.write(`       ${problem}\n`);
  }
}
process.exitCode = failed > 0 ? 1 : 0;
