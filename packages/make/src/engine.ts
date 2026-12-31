import { mysqlSoundKey } from '@rawasi/arabic';
import { mysqlSearchKey } from '@rawasi/shared';
import { parseModels, type Model, type ModelField } from './schema';
import { MakeError } from './write';

/**
 * The SQL a project's schema and migrations are written in. MariaDB reads MySQL's: the same
 * schema, the same migrations.
 */
export type SqlEngine = 'postgresql' | 'mysql';

const DATASOURCE = /^datasource\s+\w+\s*\{[\s\S]*?^\}/m;

/** The engine a schema is written for: its datasource's provider. */
export function schemaEngine(schema: string): SqlEngine {
  const provider = /provider\s*=\s*"([^"]+)"/.exec(DATASOURCE.exec(schema)?.[0] ?? '')?.[1];
  if (provider === 'mysql') return 'mysql';
  if (provider === undefined || provider === 'postgresql' || provider === 'postgres')
    return 'postgresql';
  throw new MakeError(
    `prisma/schema.prisma is for ${provider}: only postgresql and mysql (MariaDB too) are known`,
  );
}

// ── What a text is as long as ─────────────────────────────────────────────────

/** The longest index MySQL makes, in characters (3072 bytes, four a character). */
const LONGEST_INDEX = 768;
/** How long a text in a key or an index is: the first that lets every index be made. */
const KEY_LENGTHS = [255, 191, 150, 120, 100, 80, 60, 40];
const SHORT = 255;

/**
 * The starter's texts with a limit of their own (a DTO's, a hash, a code), by model: 255
 * characters unless said (0: none). Any other text outside a key has none either, as in
 * PostgreSQL, unless it has a default: 255.
 */
const STARTER: Readonly<Record<string, string>> = {
  Role: 'description:300',
  Organization: 'name crNumber vatNumber',
  OrganizationRole: 'description:300',
  Team: 'description:300',
  User: 'name passwordHash',
  ApprovalType: 'name description:500',
  ApprovalRequest: 'typeName title details:5000',
  PaymentLink:
    'payerName payerPhone payerEmail description status paidVia paidNote:500 provider providerPaymentId',
  PaymentLinkAttempt: 'provider providerPaymentId status',
  PaymentLinkRefund: 'reason:500 status problem:500',
  PaymentLinkGateway: 'provider',
  Passkey: 'name credentialHash',
  WebhookEndpoint: 'name url:1000',
  WebhookDelivery: 'event onceKey:250 status problem:500',
  Problem: 'place name message:500',
  TrashItem: 'type title:300',
  Session: 'device',
  OtpChallenge: 'codeHash',
  Subscription: 'plan interval',
  SubscriptionInvoice: 'reason paymentId',
  SubscriptionPayment: 'kind outcome',
  CmsMedia: 'name mime alt:300 sha256',
  CmsCategory: 'name description:500',
  CmsPage: 'folder:100 title summary:500 excerpt:500 seoTitle seoDescription:300 searchText:0',
  CmsPost: 'title summary:500 excerpt:500 seoTitle seoDescription:300 searchText:0',
  CmsSettings: 'email phone whatsapp',
  CmsMessage: 'name email mobile subject',
  CmsRedirect: 'fromPath:500 toPath:2000',
  CmsMissingPath: 'path:300 referrer:500',
  AuditLog: 'action actorType onBehalfOf requestId ip',
  Attachment: 'fileName contentType',
  SheetImport: 'fileName status error',
  InvoicingSeller: 'nameEn',
  InvoicingInvoice: 'kind status type notes:1000 issuedById correctionReason:500 zatcaHash',
  Notification: 'templateKey',
  NotificationDelivery: 'channel templateKey recipient provider',
  PushDevice: 'platform',
  AssistantConversation: 'title',
  AssistantMessage: 'role',
  WhatsAppNumber: 'displayPhone',
  WhatsAppMessage: 'direction type status',
  Country: 'name nameEn nationality nationalityEn dialCode',
  Region: 'name nameEn',
  Governorate: 'name nameEn',
  City: 'name nameEn',
  MarketingConversion:
    'entityType reference channel utmSource utmMedium utmCampaign utmTerm utmContent referrer landingPath:500',
  MarketingDelivery: 'error:500',
  MarketingConnection: 'testCode',
  MarketingPage: 'campaign audience',
  MarketingSpend: 'channel campaign',
  FollowUpEntry: 'kind',
  Connection: 'heldBy name kind hint',
  ConnectionToken: 'kind',
  ConnectionCall: 'method path:500',
  OauthClient: 'name secretHash',
  OauthCode: 'scopeId heldBy redirectUri:1000 codeChallenge',
};

/** How long each of those texts is: `User.name` → 255. */
export const STARTER_LENGTHS: Readonly<Record<string, number>> = Object.fromEntries(
  Object.entries(STARTER).flatMap(([model, fields]) =>
    fields.split(' ').map((field) => {
      const [name, length] = field.split(':');
      return [`${model}.${name}`, Number(length ?? SHORT)];
    }),
  ),
);

// ── The schema ────────────────────────────────────────────────────────────────

/** What each of PostgreSQL's types is in MySQL; null: what Prisma gives the field by itself. */
const TYPES: Readonly<Record<string, (args: string) => string | null>> = {
  Uuid: () => 'Char(36)',
  Timestamptz: (n) => `DateTime(${n || 6})`,
  Timestamp: (n) => `DateTime(${n || 6})`,
  Date: () => 'Date',
  Time: (n) => `Time(${n || 6})`,
  Timetz: (n) => `Time(${n || 6})`,
  Text: () => null,
  Citext: () => null,
  Xml: () => null,
  VarChar: (n) => (n && Number(n) <= 16_000 ? `VarChar(${n})` : null),
  Char: (n) => (Number(n || 1) <= 255 ? `Char(${n || 1})` : `VarChar(${n})`),
  Inet: () => 'VarChar(45)',
  Integer: () => null,
  SmallInt: () => 'SmallInt',
  BigInt: () => null,
  Boolean: () => null,
  Real: () => 'Float',
  DoublePrecision: () => 'Double',
  Decimal: (n) => `Decimal(${n || '65, 30'})`,
  Money: () => 'Decimal(19, 2)',
  JsonB: () => null,
  Json: () => null,
  ByteA: () => null,
};
const SCALAR = /^(String|Int|BigInt|Float|Decimal|Boolean|DateTime|Json|Bytes)$/;

/**
 * What a search column keeps of a text: how it is spelled (`search_text`), or how a name in it
 * sounds (`sound_text`), found in either language.
 */
export type SearchKind = 'search' | 'sound';

/** A column PostgreSQL keeps for search: which kind it is, and what it is made of. */
const SEARCH = /@default\(dbgenerated\("rawasi_(search|sound)_key\((.*)\)"\)\)\s*/;

/** The type a field says it has (`@db.Uuid`), as MySQL has it; null when it says none. */
function saidType(f: ModelField): string | null {
  const [, name, args] = /@db\.(\w+)(?:\(([^)]*)\))?/.exec(f.attrs) ?? [];
  return (name && TYPES[name]?.(args ?? '')) || null;
}

/** A text MySQL has to be told the length of: its type is not said, and nothing else keeps it. */
const isText = (f: ModelField) => f.type === 'String' && !SEARCH.test(f.attrs) && !saidType(f);

const names = (list: string) => list.split(',').map((f) => f.trim().replace(/\(.*/s, ''));

/** A field's relation: the fields that hold it here, and the ones they point at there. */
function relationOf(f: ModelField): { here: string[]; there: string[] } | undefined {
  const [, here, there] =
    /@relation\(.*?\bfields:\s*\[([^\]]*)\].*?\breferences:\s*\[([^\]]*)\]/.exec(f.attrs) ?? [];
  return here !== undefined && there !== undefined
    ? { here: names(here), there: names(there) }
    : undefined;
}

/** The fields of each of a model's keys, indexes and foreign keys (MySQL indexes those too). */
function indexesOf(model: Model): string[][] {
  return [
    ...model.fields.filter((f) => /@(id|unique)\b/.test(f.attrs)).map((f) => [f.name]),
    ...[...model.text.matchAll(/@@(?:id|unique|index)\(\s*(?:fields:\s*)?\[([^\]]*)\]/g)].map((m) =>
      names(m[1]!),
    ),
    ...model.fields.flatMap((f) => relationOf(f)?.here ?? []).map((f) => [f]),
  ];
}

/** How long each text in a key or an index is, so that every one of them can be made. */
function keyLengths(
  model: Model,
  lengths: Readonly<Record<string, number>>,
  problems: Set<string>,
): Map<string, number> {
  const fields = new Map(model.fields.map((f) => [f.name, f]));
  const known = (f: ModelField) =>
    isText(f)
      ? lengths[`${model.name}.${f.name}`] || undefined
      : Number(/Char\((\d+)\)/.exec(saidType(f) ?? '')?.[1] ?? LONGEST_INDEX);
  const made = new Map<string, number>();
  for (const index of indexesOf(model)) {
    const texts = index.flatMap((n) => fields.get(n) ?? []).filter((f) => f.type === 'String');
    const open = texts.filter((f) => known(f) === undefined);
    // Anything but a text is a few bytes: three characters at most.
    const taken =
      texts.reduce((sum, f) => sum + (known(f) ?? 0), 0) + (index.length - texts.length) * 3;
    const length = KEY_LENGTHS.find((l) => taken + open.length * l <= LONGEST_INDEX);
    if (!length) {
      problems.add(
        `${model.name}: an index of ${index.join(', ')} is longer than the ${LONGEST_INDEX} characters MySQL allows`,
      );
      continue;
    }
    for (const f of open) made.set(f.name, Math.min(length, made.get(f.name) ?? length));
    for (const f of texts) if (isText(f) && known(f)) made.set(f.name, known(f)!);
  }
  return made;
}

/**
 * A schema.prisma written for PostgreSQL, for MySQL and MariaDB: the same models and fields, each
 * with the type those databases have for it. A text in a key or an index gets a length (255
 * characters, less where an index would be too long), and so does one with a default or a limit in
 * `lengths` (`User.name` → 255); any other text is as long as it likes. A search column
 * (`search_text`, `sound_text`) is a plain field here: its migration (`mysqlMigration`) makes the
 * database keep it. Throws, naming each of them, when fields use what only PostgreSQL has (lists,
 * its own functions and indexes).
 */
export function mysqlSchema(
  schema: string,
  lengths: Readonly<Record<string, number>> = STARTER_LENGTHS,
): string {
  const problems = new Set<string>();
  const line = (model: Model, keyed: Map<string, number>, text: string): string => {
    if (/^\s*@@index\(.*\btype:\s*(?!BTree)/.test(text))
      problems.add(`${model.name}: ${text.trim()} is an index only PostgreSQL has`);
    const f = model.fields.find((x) => x.name === /^\s*(\w+)\s/.exec(text)?.[1]);
    if (!f || !SCALAR.test(f.type)) return text;
    const said = /@db\.(\w+)/.exec(f.attrs)?.[1];
    if (said && !TYPES[said])
      problems.add(`${model.name}.${f.name}: @db.${said} is a type only PostgreSQL has`);
    if (f.list) {
      problems.add(
        `${model.name}.${f.name}: ${f.type}[] is a list only PostgreSQL has: make it Json @default("[]")`,
      );
      return text;
    }
    if (SEARCH.test(f.attrs)) return `${text.replace(SEARCH, '')} @db.LongText`;
    const length =
      keyed.get(f.name) ??
      lengths[`${model.name}.${f.name}`] ??
      (/@default\(/.test(f.attrs) ? SHORT : 0);
    const type = isText(f) ? (length ? `VarChar(${length})` : 'LongText') : saidType(f);
    let out = text
      .replace(/\s*@db\.\w+(\([^)]*\))?/, '')
      .replace('dbgenerated("gen_random_uuid()")', 'dbgenerated("(uuid())")');
    // MySQL gives no default to a text without a length: what writes the record says it.
    if (type === 'LongText') out = out.replace(/\s*@default\("(?:[^"\\]|\\.)*"\)/, '');
    const own = /dbgenerated\("(?!\(uuid\(\)\)")([^"]*)"\)/.exec(out)?.[1];
    if (own) problems.add(`${model.name}.${f.name}: ${own} is written for PostgreSQL`);
    return type ? `${out} @db.${type}` : out;
  };
  const models = new Map(parseModels(schema).map((m) => [m.name, m]));
  const converted = schema
    .replace(DATASOURCE, (block) =>
      block
        .replace(/(provider\s*=\s*)"[^"]*"/, '$1"mysql"')
        .replace(/^\s*(extensions|schemas)\s*=.*\n/gm, ''),
    )
    .replace(/^model (\w+) \{\n[\s\S]*?\n\}/gm, (block, name: string) => {
      const model = models.get(name)!;
      const keyed = keyLengths(model, lengths, problems);
      return (
        block
          .split('\n')
          // The first opens the model: no field, even where one is called `model`.
          .map((text, i) => (i === 0 ? text : line(model, keyed, text)))
          .join('\n')
      );
    });
  if (problems.size)
    throw new MakeError(
      `Not everything in the schema can move to MySQL:\n${[...problems].map((p) => `  ${p}`).join('\n')}`,
    );
  return converted;
}

// ── The migrations ────────────────────────────────────────────────────────────

/** A person's or a thing's name: compared and sorted as people read it, not letter for letter. */
const HUMAN = /^(name|title|label)$|(Name|Title|Label)$/;

const columnOf = (f: ModelField) => /@map\("([^"]+)"\)/.exec(f.attrs)?.[1] ?? f.name;

/**
 * The text columns to compare letter for letter, by table: those in a key or an index that are not
 * a name. MySQL's usual comparing takes «مُحمَّد» for «محمد» and «A» for «a»: right for a name, wrong
 * for an address, a token or an email.
 */
function exactColumns(models: Model[]): Map<string, Set<string>> {
  const byName = new Map(models.map((m) => [m.name, m]));
  const exact = (model: Model, f: ModelField, seen: ModelField[] = []): boolean => {
    // A foreign key compares as the key it points at does, or MySQL refuses it.
    for (const by of model.fields) {
      const relation = relationOf(by);
      const target = byName.get(by.type);
      const at = relation?.here.indexOf(f.name) ?? -1;
      const other = target?.fields.find((x) => at >= 0 && x.name === relation!.there[at]);
      if (target && other && !seen.includes(other)) return exact(target, other, [...seen, other]);
    }
    return !HUMAN.test(f.name);
  };
  return new Map(
    models.map((model) => {
      const keyed = new Set(indexesOf(model).flat());
      return [
        model.table,
        new Set(
          model.fields
            .filter((f) => keyed.has(f.name) && isText(f) && exact(model, f))
            .map(columnOf),
        ),
      ];
    }),
  );
}

/** One word of an expression as PostgreSQL prints it: `((name || ' '::text) || email)`. */
const WORD = /\s*(->>|\|\||::\w+|[(),]|'(?:[^']|'')*'|"[^"]+"|\w+)/y;

/**
 * What a search column is made of, as MySQL writes it: `((name || ' '::text) || email)` →
 * CONCAT(`name`, ' ', `email`). It knows what the starter and `make:module` write: columns, texts,
 * `||`, COALESCE and a field of a JSON column (`buyer ->> 'name'::text`).
 */
export function mysqlSearchSource(expression: string): string {
  const unknown = () =>
    new MakeError(`What the search column is made of is not understood: ${expression}`);
  const words: string[] = [];
  WORD.lastIndex = 0;
  while (WORD.lastIndex < expression.trimEnd().length) {
    const word = WORD.exec(expression)?.[1];
    if (!word) throw unknown();
    // A cast says what MySQL knows already.
    if (!word.startsWith('::')) words.push(word);
  }
  let at = 0;
  const take = (expected?: string) => {
    const word = words[at++];
    if (word === undefined || (expected && word !== expected)) throw unknown();
    return word;
  };
  const concat = (parts: string[]) =>
    parts.length > 1 ? `CONCAT(${parts.join(', ')})` : parts[0]!;
  const joined = (): string[] => {
    const parts = one();
    while (words[at] === '||') {
      take('||');
      parts.push(...one());
    }
    return parts;
  };
  const one = (): string[] => {
    const word = take();
    if (word === '(') {
      const inside = joined();
      take(')');
      return inside;
    }
    if (word.startsWith("'")) return [word.replace(/\\/g, '\\\\')];
    if (/^coalesce$/i.test(word)) {
      take('(');
      const args = [concat(joined())];
      while (words[at] === ',') {
        take(',');
        args.push(concat(joined()));
      }
      take(')');
      return [`COALESCE(${args.join(', ')})`];
    }
    const column = word.replace(/^"|"$/g, '');
    if (!/^\w+$/.test(column)) throw unknown();
    if (words[at] !== '->>') return [`\`${column}\``];
    take('->>');
    return [`JSON_VALUE(\`${column}\`, '$."${take().slice(1, -1)}"')`];
  };
  const source = concat(joined());
  if (at !== words.length) throw unknown();
  return source;
}

const MYSQL_KEYS: Readonly<Record<SearchKind, (source: string) => string>> = {
  search: mysqlSearchKey,
  sound: mysqlSoundKey,
};

/** A search column the database keeps by itself, from `source` (MySQL's own SQL). */
export const mysqlSearchColumn = (source: string, kind: SearchKind = 'search') =>
  `LONGTEXT GENERATED ALWAYS AS (${MYSQL_KEYS[kind](source)}) STORED`;

/** Each search column of a schema written for PostgreSQL, by `table.column`, as MySQL keeps it. */
export function mysqlSearchColumns(schema: string): Map<string, string> {
  return new Map(
    parseModels(schema).flatMap((m) =>
      m.fields.flatMap((f) => {
        const [, kind, source] = SEARCH.exec(f.attrs) ?? [];
        if (!source) return [];
        const kept = mysqlSearchColumn(mysqlSearchSource(source), kind as SearchKind);
        return [[`${m.table}.${columnOf(f)}`, kept] as const];
      }),
    ),
  );
}

/**
 * What the records already there get in the JSON columns a statement adds. Prisma says no default for
 * them, and MariaDB would keep an empty text, which is not JSON: reading the record fails.
 */
function fillJson(statement: string, model: Model | undefined): string {
  const values = [...statement.matchAll(/ADD COLUMN `(\w+)` JSON\b/g)].flatMap(([, column]) => {
    const attrs = model?.fields.find((f) => columnOf(f) === column)?.attrs ?? '';
    const said = /@default\(("(?:[^"\\]|\\.)*")\)/.exec(attrs)?.[1];
    if (!said) return [];
    const text = (JSON.parse(said) as string).replace(/[\\']/g, (c) => c + c);
    return [`\`${column}\` = '${text}'`];
  });
  return values.length
    ? `${statement}\nUPDATE \`${model!.table}\` SET ${values.join(', ')};`
    : statement;
}

/**
 * A migration Prisma wrote for `mysqlSchema`'s schema (`prisma migrate diff`), with what Prisma
 * cannot say: each `search_text` and `sound_text` kept by the database, the texts in keys that are
 * not names compared letter for letter, and the default of a JSON column for the records already
 * there. `schema` is the one written for PostgreSQL.
 */
export function mysqlMigration(sql: string, schema: string): string {
  const models = parseModels(schema);
  const exact = exactColumns(models);
  const search = mysqlSearchColumns(schema);
  let table = '';
  return sql
    .split('\n')
    .map((line) => {
      table = /^(?:CREATE|ALTER) TABLE `(\w+)`/.exec(line)?.[1] ?? table;
      return line.replace(
        /^(\s+|.*?(?:ADD COLUMN|MODIFY) )`(\w+)` (\w+(?:\([^)]*\))?)(.*?)([,;]?)$/,
        (whole, before: string, column: string, type: string, rest: string, end: string) => {
          const kept = search.get(`${table}.${column}`);
          if (kept) return `${before}\`${column}\` ${kept}${end}`;
          return exact.get(table)?.has(column) && type.startsWith('VARCHAR')
            ? `${before}\`${column}\` ${type} COLLATE utf8mb4_bin${rest}${end}`
            : whole;
        },
      );
    })
    .join('\n')
    .replace(/^ALTER TABLE `(\w+)`[\s\S]*?;$/gm, (statement, name: string) =>
      fillJson(
        statement,
        models.find((m) => m.table === name),
      ),
    );
}
