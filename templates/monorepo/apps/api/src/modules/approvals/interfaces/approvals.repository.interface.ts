import type { ApprovalRequest, ApprovalStatus } from '@rawasi/approvals';
import type { Db } from '../../../database/prisma.service';
import type { Approver, PathStep, Person } from '../common/path';

export const APPROVALS_REPOSITORY = Symbol('APPROVALS_REPOSITORY');

export interface TypeRow {
  id: string;
  /** A kind of record of the project's own; null for one people ask for themselves. */
  kind: string | null;
  name: string;
  description: string | null;
  asksAmount: boolean;
  steps: PathStep[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
export type TypeData = Omit<TypeRow, 'id' | 'createdAt' | 'updatedAt'>;

/** What is kept of a request besides the rules' own (`ApprovalRequest`). */
export interface RequestRow extends ApprovalRequest {
  scopeId: string;
  typeId: string | null;
  typeName: string;
  title: string;
  details: string | null;
  amount: number | null;
  version: number;
}

export interface DelegationRow {
  userId: string;
  delegateId: string;
  startsOn: Date;
  endsOn: Date;
}

export interface RequestFilter {
  scopeId: string;
  search?: string;
  status?: ApprovalStatus;
  typeId?: string;
  requesterId?: string;
  /** What waits for any of these: the person, and whoever they stand in for. */
  waitingFor?: readonly Pick<Person, 'id' | 'roleId'>[];
}

export interface IApprovalsRepository {
  types(
    scopeId: string,
    q: { search?: string; activeOnly?: boolean; skip: number; take: number },
  ): Promise<{ rows: TypeRow[]; total: number }>;
  type(scopeId: string, id: string): Promise<TypeRow | null>;
  typeByName(scopeId: string, name: string): Promise<{ id: string } | null>;
  typeOfKind(scopeId: string, kind: string): Promise<TypeRow | null>;
  createType(scopeId: string, data: TypeData): Promise<{ id: string }>;
  updateType(scopeId: string, id: string, data: Partial<TypeData>): Promise<void>;
  deleteType(scopeId: string, id: string, db?: Db): Promise<void>;

  requests(
    filter: RequestFilter,
    page: { skip: number; take: number; oldestFirst?: boolean },
  ): Promise<{ rows: RequestRow[]; total: number }>;
  count(filter: RequestFilter): Promise<number>;
  request(id: string, scopeId?: string): Promise<RequestRow | null>;
  latestOf(scopeId: string, kind: string, subjectId: string): Promise<RequestRow | null>;
  create(request: Omit<RequestRow, 'version'>): Promise<void>;
  /** False when someone saved it since it was read: read again. */
  save(id: string, version: number, next: ApprovalRequest): Promise<boolean>;
  /** The places where something waits, for the morning's word. */
  scopesWaiting(): Promise<string[]>;

  /** Who is in the scope and may sign in, with their role there. */
  people(
    scopeId: string,
    among?: { ids?: readonly string[]; approvers?: readonly Approver[] },
  ): Promise<Person[]>;
  /** The names of accounts, in the scope or not any more. */
  names(ids: readonly string[]): Promise<Map<string, string>>;
  roleNames(scopeId: string, ids: readonly string[]): Promise<Map<string, string>>;
  /** Who a step may be given to: the roles first, then the people. */
  approvers(
    scopeId: string,
    q: { search?: string; skip: number; take: number },
  ): Promise<{ rows: (Approver & { name: string; note: string | null })[]; total: number }>;

  /** Who handed their approvals to this person, on this day. */
  handedTo(scopeId: string, userId: string, today: Date): Promise<string[]>;
  /** Who stands in for these people, on this day: person → delegate. */
  delegates(scopeId: string, ids: readonly string[], today: Date): Promise<Map<string, string>>;
  delegation(scopeId: string, userId: string): Promise<DelegationRow | null>;
  setDelegation(
    scopeId: string,
    row: DelegationRow | { userId: string; delegateId: null },
  ): Promise<void>;
}
