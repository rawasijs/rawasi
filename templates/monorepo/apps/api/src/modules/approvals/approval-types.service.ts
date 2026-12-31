import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { ListQuery, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { paginated, type Locale } from '@rawasi/shared';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { isUniqueViolation } from '../../database/prisma-errors';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import { TRASH, type ITrash } from '../trash/interfaces/trash.interface';
import { ApprovalsRegistry } from './approvals.registry';
import { stuckStep, type PathStep } from './common/path';
import type {
  ApprovalKindDto,
  ApprovalTypeDto,
  ApprovalTypesQueryDto,
  CreateApprovalTypeDto,
  SaveApprovalStepDto,
  UpdateApprovalTypeDto,
} from './dto/approval-type.dto';
import {
  APPROVALS_REPOSITORY,
  type IApprovalsRepository,
  type TypeRow,
} from './interfaces/approvals.repository.interface';
import type { IApprovalTypesService } from './interfaces/approvals.service.interface';
// rawasi:feature organizations
import { DEFAULT_SCOPE } from './scope';
// rawasi:end organizations

const TYPE = 'approval-types';

/** The kinds of requests people may ask for, and who agrees to each, step by step. */
@Injectable()
export class ApprovalTypesService implements IApprovalTypesService {
  constructor(
    @Inject(APPROVALS_REPOSITORY) private readonly repo: IApprovalsRepository,
    private readonly registry: ApprovalsRegistry,
    @Inject(TRASH) private readonly trash: ITrash,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  async list(scopeId: string, q: ListQuery<ApprovalTypesQueryDto>) {
    const { rows, total } = await this.repo.types(scopeId, {
      search: q.search,
      activeOnly: q.active === true,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(await this.named(scopeId, rows), total, q.page, q.limit);
  }

  kinds(locale: Locale): ApprovalKindDto[] {
    return [...this.registry.kinds()].map(([kind, k]) => ({
      kind,
      label: k.label[locale] ?? k.label.ar,
      hasAmount: k.hasAmount,
    }));
  }

  async approvers(scopeId: string, q: ListQuery<SearchPaginationQueryDto>) {
    const { rows, total } = await this.repo.approvers(scopeId, {
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(rows, total, q.page, q.limit);
  }

  async get(scopeId: string, id: string): Promise<ApprovalTypeDto> {
    return (await this.named(scopeId, [await this.row(scopeId, id)]))[0]!;
  }

  async create(scopeId: string, dto: CreateApprovalTypeDto): Promise<ApprovalTypeDto> {
    const kind = dto.kind ?? null;
    if (kind) {
      if (!this.registry.kinds().has(kind)) throw invalid('kind', 'No such kind of record');
      if (await this.repo.typeOfKind(scopeId, kind))
        throw AppError.conflict(
          ERROR_CODES.ALREADY_EXISTS,
          'This kind of record has its path already',
          'kind',
        );
    }
    const asksAmount = kind
      ? this.registry.kinds().get(kind)!.hasAmount
      : (dto.asksAmount ?? false);
    const steps = await this.checked(scopeId, dto.steps, asksAmount);
    await this.assertNameFree(scopeId, dto.name, null);
    const { id } = await this.write(() =>
      this.repo.createType(scopeId, {
        ...{ kind, name: dto.name, description: dto.description ?? null, asksAmount, steps },
        isActive: dto.isActive ?? true,
      }),
    );
    const made = await this.get(scopeId, id);
    // rawasi:feature audit
    await this.record(scopeId, 'created', null, made);
    // rawasi:end audit
    return made;
  }

  async update(scopeId: string, id: string, dto: UpdateApprovalTypeDto): Promise<ApprovalTypeDto> {
    const row = await this.row(scopeId, id);
    // rawasi:feature audit
    const before = (await this.named(scopeId, [row]))[0]!;
    // rawasi:end audit
    const asksAmount = row.kind ? row.asksAmount : (dto.asksAmount ?? row.asksAmount);
    // Turning the amount off is checked against the steps that stay.
    const steps =
      dto.steps || asksAmount !== row.asksAmount
        ? await this.checked(scopeId, dto.steps ?? row.steps, asksAmount)
        : undefined;
    if (dto.name !== undefined) await this.assertNameFree(scopeId, dto.name, id);
    await this.write(() =>
      this.repo.updateType(scopeId, id, {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        asksAmount,
        ...(steps ? { steps } : {}),
      }),
    );
    const after = await this.get(scopeId, id);
    // rawasi:feature audit
    await this.record(scopeId, 'updated', before, after);
    // rawasi:end audit
    return after;
  }

  /** What was asked for keeps its path, and its place in the lists. */
  async remove(scopeId: string, id: string): Promise<void> {
    const before = await this.get(scopeId, id);
    await this.trash.remove(
      {
        ...{ type: TYPE, model: 'ApprovalType', id, title: before.name },
        // rawasi:feature organizations
        ...(scopeId === DEFAULT_SCOPE ? {} : { organizationId: scopeId }),
        // rawasi:end organizations
      },
      (tx) => this.repo.deleteType(scopeId, id, tx),
    );
    // rawasi:feature audit
    await this.record(scopeId, 'deleted', before, null);
    // rawasi:end audit
  }

  /** Every approver is there, and each step can be finished by those it names. */
  private async checked(
    scopeId: string,
    given: readonly SaveApprovalStepDto[] | readonly PathStep[],
    asksAmount: boolean,
  ): Promise<PathStep[]> {
    const steps = given.map(({ name, approvers, required, above }): PathStep => ({
      name,
      approvers: approvers.map(({ type, id }) => ({ type, id })),
      required,
      above: asksAmount ? (above ?? null) : null,
    }));
    const all = steps.flatMap((s) => s.approvers);
    const [people, roles] = await Promise.all([
      this.repo.people(scopeId, { approvers: all }),
      this.repo.roleNames(
        scopeId,
        all.filter((a) => a.type === 'role').map((a) => a.id),
      ),
    ]);
    const known = new Set([...people.map((p) => p.id), ...roles.keys()]);
    const unknown = steps.findIndex((s) => s.approvers.some((a) => !known.has(a.id)));
    if (unknown >= 0) throw invalid(`steps.${unknown}.approvers`, 'Someone in it is not here');
    const stuck = stuckStep(steps, people, '');
    if (stuck)
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.APPROVAL_STEP_EMPTY,
        'Fewer people hold this step than it asks to agree',
        { field: `steps.${steps.indexOf(stuck)}.required`, meta: { step: stuck.name } },
      );
    return steps;
  }

  private async named(scopeId: string, rows: readonly TypeRow[]): Promise<ApprovalTypeDto[]> {
    const all = rows.flatMap((r) => r.steps.flatMap((s) => s.approvers));
    const idsOf = (type: string) => all.filter((a) => a.type === type).map((a) => a.id);
    const [people, roles] = await Promise.all([
      this.repo.names(idsOf('user')),
      this.repo.roleNames(scopeId, idsOf('role')),
    ]);
    return rows.map((r) => ({
      ...r,
      steps: r.steps.map((s) => ({
        ...s,
        approvers: s.approvers.map((a) => ({
          ...a,
          name: (a.type === 'user' ? people : roles).get(a.id) ?? null,
        })),
      })),
    }));
  }

  private async row(scopeId: string, id: string): Promise<TypeRow> {
    const row = await this.repo.type(scopeId, id);
    if (!row) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Kind of request not found');
    return row;
  }

  private async assertNameFree(scopeId: string, name: string, exceptId: string | null) {
    const other = await this.repo.typeByName(scopeId, name);
    if (other && other.id !== exceptId) throw nameTaken();
  }

  private async write<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (isUniqueViolation(e)) throw nameTaken();
      throw e;
    }
  }
  // rawasi:feature audit

  private record(
    scopeId: string,
    action: 'created' | 'updated' | 'deleted',
    before: ApprovalTypeDto | null,
    after: ApprovalTypeDto | null,
  ) {
    const type = (after ?? before)!;
    return this.audit.record({
      ...{ entityType: TYPE, entityId: type.id, action, description: type.name },
      before: before && { ...before },
      after: after && { ...after },
      ...(scopeId === 'default' ? {} : { scopeId }),
    });
  }
  // rawasi:end audit
}

const nameTaken = () =>
  AppError.conflict(ERROR_CODES.ALREADY_EXISTS, 'A kind of request has this name', 'name');
const invalid = (field: string, message: string) =>
  AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.NOT_FOUND, message, { field });
