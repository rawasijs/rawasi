import type { Principal } from '@rawasi/nest-auth';
import { vi, type Mock } from 'vitest';
import { loadEnv, type Env } from '../../../config/env';
import type { PrismaService } from '../../../database/prisma.service';
import type {
  ClientRow,
  CodeRow,
  ConnectionRow,
  IConnectionsRepository,
  NewConnection,
} from '../interfaces/connections.repository.interface';
import { STAFF_SCOPE } from '../scope';

export const NOW = new Date('2026-12-16T09:00:00Z');
export const CLIENT = '11111111-1111-4111-8111-111111111111';

type Mocked<T> = { [K in keyof T]: Mock };

/** Settings as the tests run with them. */
export const testEnv = (over: Record<string, string> = {}): Env =>
  loadEnv({
    DATABASE_URL: 'postgresql://x@localhost/x',
    JWT_SECRET: 'test-secret-that-is-long-enough-for-hs256-0001',
    ENCRYPTION_KEYS: 'k1:BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=',
    ...over,
  });

export const inTransaction = {
  $transaction: (work: (tx: unknown) => unknown) => work({}),
} as unknown as PrismaService;

export const me: Principal = { type: 'user', id: 'u1', userId: 'u1', permissions: [] };

export const connectionRow = (over: Partial<ConnectionRow> = {}): ConnectionRow => ({
  id: 'c1',
  scopeId: STAFF_SCOPE,
  heldBy: STAFF_SCOPE,
  userId: 'u1',
  name: 'Claude',
  kind: 'key',
  clientId: null,
  permissions: ['users:view'],
  hint: 'abcd',
  expiresAt: null,
  lastUsedAt: null,
  revokedAt: null,
  createdAt: NOW,
  user: { id: 'u1', name: 'سارة', isActive: true },
  ...over,
});

export const clientRow = (over: Partial<ClientRow> = {}): ClientRow => ({
  id: CLIENT,
  name: 'Claude',
  redirectUris: ['https://claude.ai/cb'],
  secretHash: null,
  createdAt: NOW,
  ...over,
});

export const codeRow = (over: Partial<CodeRow> = {}): CodeRow => ({
  id: 'k1',
  codeHash: 'hash',
  clientId: CLIENT,
  client: clientRow(),
  userId: 'u1',
  scopeId: STAFF_SCOPE,
  heldBy: STAFF_SCOPE,
  permissions: ['users:view'],
  redirectUri: 'https://claude.ai/cb',
  codeChallenge: null,
  expiresAt: new Date(NOW.getTime() + 60_000),
  usedAt: null,
  connectionId: null,
  createdAt: NOW,
  ...over,
});

/** Sarah's programs, on the staff: she may give `users:view`, and nothing else. */
export const connectionsRepo = (): Mocked<IConnectionsRepository> => ({
  holder: vi.fn().mockResolvedValue({ heldBy: STAFF_SCOPE, permissions: ['users:view'] }),
  working: vi.fn((rows: ConnectionRow[]) => Promise.resolve(new Set(rows.map((r) => r.id)))),
  findPage: vi.fn().mockResolvedValue({ rows: [connectionRow()], total: 1 }),
  lookup: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
  find: vi.fn().mockResolvedValue(connectionRow()),
  create: vi.fn((d: NewConnection) => Promise.resolve(connectionRow({ ...d, id: 'c9' }))),
  update: vi.fn((_id: string, d: Partial<ConnectionRow>) => Promise.resolve(connectionRow(d))),
  end: vi.fn(),
  endOthers: vi.fn(),
  addToken: vi.fn(),
  findByToken: vi.fn().mockResolvedValue(null),
  touch: vi.fn(),
  createClient: vi.fn((d: Partial<ClientRow>) => Promise.resolve(clientRow(d))),
  findClient: vi.fn().mockResolvedValue(clientRow()),
  createCode: vi.fn(),
  findCode: vi.fn().mockResolvedValue(null),
  useCode: vi.fn().mockResolvedValue(true),
  codeBecame: vi.fn(),
  addCall: vi.fn().mockResolvedValue(undefined),
  findCalls: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
  tidy: vi.fn().mockResolvedValue(3),
  insert: vi.fn(),
  findByHash: vi.fn().mockResolvedValue(null),
  markUsed: vi.fn().mockResolvedValue(true),
  revokeFamily: vi.fn(),
});

export const asRepo = (repo: Mocked<IConnectionsRepository>) =>
  repo as unknown as IConnectionsRepository;
export type MockedRepo = Mocked<IConnectionsRepository>;
