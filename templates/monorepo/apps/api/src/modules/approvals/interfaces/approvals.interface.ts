import type { Localized } from '@rawasi/shared';

/** Asks for an approval from any module: `@Inject(APPROVALS)`. */
export const APPROVALS = Symbol('APPROVALS');

/** A kind of record of the project's own that may need an approval first. */
export interface ApprovalKind {
  /** What a request of it is called where its path is set: «صرف دفعة». */
  label: Localized;
  /** Whether a step may be only for the ones over an amount. */
  hasAmount: boolean;
  /** Its page in the web app. */
  page(subjectId: string): string;
  /**
   * What happens once everyone agreed, and once someone did not (or it was withdrawn). Run by a job
   * and tried again when it throws, so each must bear being run twice.
   */
  approved(subject: ApprovalSubject): Promise<void>;
  rejected(subject: ApprovalSubject): Promise<void>;
}
export interface ApprovalSubject {
  scopeId: string;
  subjectId: string;
  /** Who asked, and the approval itself. */
  requesterId: string | null;
  requestId: string;
}

export interface AskFor {
  /** The organization's id; `DEFAULT_SCOPE` in an app without organizations. */
  scopeId: string;
  kind: string;
  subjectId: string;
  requesterId: string;
  title: string;
  details?: string;
  /** Halalas. */
  amount?: number;
}

export interface IApprovals {
  /** Called once by the module that owns the records, as it starts. */
  kind(key: string, kind: ApprovalKind): void;
  /**
   * Asks for one, after the record is saved. Null when nobody has set a path for this kind (or no
   * step of it is for this amount): it needs no approval, and the caller goes on.
   */
  ask(request: AskFor): Promise<{ id: string } | null>;
  /** How the last one asked for a record stands; null when none was. */
  stateOf(
    scopeId: string,
    kind: string,
    subjectId: string,
  ): Promise<{ id: string; status: 'pending' | 'approved' | 'rejected' | 'cancelled' } | null>;
}
