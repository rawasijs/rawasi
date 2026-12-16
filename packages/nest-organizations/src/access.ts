import {
  createParamDecorator,
  HttpStatus,
  Inject,
  Injectable,
  type ExecutionContext,
} from '@nestjs/common';
import type { AccessChecker, Principal, RequestWithPrincipal } from '@rawasi/nest-auth';
import { AppError, currentContext } from '@rawasi/nest-common';
import { ORGANIZATION_ERROR_CODES as E } from './errors';
import { memberPermissions } from './rules';

/** What the project's resolver says about one person and one organization, read together. */
export interface OrganizationAccessRecord {
  /** The organization, or null when none has that id. `active` is false while it is suspended. */
  organization: { id: string; active: boolean } | null;
  /** The person's place there, or null when they are not a member. */
  member: { roleId: string; isOwner: boolean; permissions: readonly string[] } | null;
}

/**
 * Reads an organization and a person's membership in it from the project's tables (one query:
 * the organization with that person's membership and its role). `templates/prisma` and
 * `templates/typeorm` have one.
 */
export interface OrganizationResolver {
  resolve(userId: string, organizationId: string): Promise<OrganizationAccessRecord>;
}
export const ORGANIZATION_RESOLVER = Symbol('ORGANIZATION_RESOLVER');

export interface OrganizationsOptions {
  /**
   * Every key a role inside an organization may hold: `organizationKeys(PERMISSION_CATALOG)` from
   * `@rawasi/shared`. The catalog's other keys are the platform's, held only by its staff roles.
   */
  organizationKeys: readonly string[];
  /** The header naming the organization a request acts in (default `x-organization-id`). */
  header?: string;
  /** Which ids may reach the resolver (default: a UUID); any other is "not a member". */
  isOrganizationId?: (id: string) => boolean;
}
export const ORGANIZATIONS_OPTIONS = Symbol('ORGANIZATIONS_OPTIONS');

export const DEFAULT_ORGANIZATION_HEADER = 'x-organization-id';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The organization a request acts in, as `@ActiveOrganization()` gives it. */
export interface OrganizationContext {
  id: string;
  /** The caller's role there; null when they act there as one of the people who run the app. */
  roleId: string | null;
  isOwner: boolean;
  /** Every organization key the caller holds there (what the apps show and hide by). */
  permissions: readonly string[];
}

export type RequestWithOrganization = RequestWithPrincipal & {
  organization?: OrganizationContext;
};

const CONTEXT_KEY = 'rawasi:organization';

function headerOf(request: RequestWithPrincipal, name: string): string | undefined {
  const value = request.headers[name.toLowerCase()];
  const first = (Array.isArray(value) ? value[0] : value)?.trim();
  return first ? first : undefined;
}

const notMember = () =>
  AppError.forbidden(E.ORGANIZATION_NOT_MEMBER, 'You are not a member of this organization');

/**
 * Permissions in organizations, as `ACCESS_CHECKER` for `@rawasi/nest-auth`'s `PermissionsGuard`.
 *
 * A route that names an organization key acts in one organization: the one in
 * `x-organization-id` (or the one a principal's `claims.organizationId` binds it to, as an API key
 * made in an organization). The caller holds a key there through their role in it, or through
 * their platform role (`principal.permissions`), which counts in every organization: the people
 * who run the app. A platform admin holds everything. A route naming only platform keys needs no
 * organization: they come from the platform role alone. An API key holds a key it was given only
 * while its maker's membership holds it too.
 *
 * Answers 400 `ORGANIZATION_REQUIRED` without the header, 403 `ORGANIZATION_NOT_MEMBER` to someone
 * who is not a member (or when there is no such organization), 403 `ORGANIZATION_SUSPENDED` to its
 * members while it is suspended; the people who run the app get 404 `ORGANIZATION_NOT_FOUND` and
 * pass through a suspension. On success the organization is on `request.organization`.
 */
@Injectable()
export class OrganizationAccessChecker implements AccessChecker {
  private readonly organizationKeys: readonly string[];
  private readonly isOrganizationKey: (key: string) => boolean;
  private readonly header: string;
  private readonly isOrganizationId: (id: string) => boolean;

  constructor(
    @Inject(ORGANIZATIONS_OPTIONS) options: OrganizationsOptions,
    @Inject(ORGANIZATION_RESOLVER) private readonly resolver: OrganizationResolver,
  ) {
    this.organizationKeys = [...options.organizationKeys];
    const keys = new Set(options.organizationKeys);
    this.isOrganizationKey = (key) => keys.has(key);
    this.header = options.header ?? DEFAULT_ORGANIZATION_HEADER;
    this.isOrganizationId = options.isOrganizationId ?? ((id) => UUID.test(id));
  }

  async check(
    principal: Principal,
    keys: readonly string[],
    mode: 'all' | 'any',
    request: RequestWithPrincipal,
  ): Promise<boolean> {
    const granted = new Set(principal.permissions ?? []);
    const admin = principal.isAdmin === true;
    const passes = (held: (key: string) => boolean) =>
      mode === 'all' ? keys.every(held) : keys.some(held);

    if (!keys.some(this.isOrganizationKey)) return admin || passes((k) => granted.has(k));

    const id = this.organizationIdOf(principal, request);
    const record = this.isOrganizationId(id)
      ? await this.resolver.resolve(principal.userId, id)
      : { organization: null, member: null };
    const organization = record.organization;
    const member = organization ? record.member : null;
    const isKey = principal.type === 'api-key';
    // The people who run the app act in any organization: an admin, or a person whose platform
    // role holds organization keys. An API key never does.
    const operator = admin || (!isKey && this.organizationKeys.some((k) => granted.has(k)));

    if (!organization) {
      if (operator)
        throw AppError.notFound(E.ORGANIZATION_NOT_FOUND, 'There is no such organization');
      throw notMember();
    }
    if (!member && !operator) throw notMember();
    if (!organization.active && !operator) {
      throw AppError.forbidden(
        E.ORGANIZATION_SUSPENDED,
        'This organization is suspended; contact the people who run the app',
      );
    }

    const fromMembership = new Set(member ? memberPermissions(member, this.organizationKeys) : []);
    const held = (key: string): boolean => {
      if (admin) return true;
      if (!this.isOrganizationKey(key)) return granted.has(key);
      // An API key: what it was given, while its maker holds it there too.
      if (isKey) return granted.has(key) && fromMembership.has(key);
      return granted.has(key) || fromMembership.has(key);
    };
    if (!passes(held)) return false;

    const context: OrganizationContext = {
      id: organization.id,
      roleId: member?.roleId ?? null,
      isOwner: member?.isOwner ?? false,
      permissions: this.organizationKeys.filter(held),
    };
    (request as RequestWithOrganization).organization = context;
    currentContext()?.values.set(CONTEXT_KEY, context);
    return true;
  }

  private organizationIdOf(principal: Principal, request: RequestWithPrincipal): string {
    const bound = principal.claims?.organizationId;
    const sent = headerOf(request, this.header);
    if (typeof bound === 'string' && bound) {
      if (sent && sent !== bound) throw notMember();
      return bound;
    }
    if (!sent) {
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        E.ORGANIZATION_REQUIRED,
        `This works inside an organization: send its id in ${this.header}`,
      );
    }
    return sent;
  }
}

/**
 * The organization the request acts in. Only on routes naming an organization key (the checker
 * sets it); anywhere else it is a mistake in the code, answered 500.
 */
export function organizationOf(request: unknown): OrganizationContext {
  const organization = (request as RequestWithOrganization).organization;
  if (!organization) {
    throw new Error(
      'No organization on this request: only a route that names an organization permission has one',
    );
  }
  return organization;
}

/** The organization the request acts in, outside the request (an audit entry, a log line). */
export function currentOrganization(): OrganizationContext | undefined {
  return currentContext()?.values.get(CONTEXT_KEY) as OrganizationContext | undefined;
}

/** `@ActiveOrganization() org: OrganizationContext`: the organization the route acts in. */
export const ActiveOrganization = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): OrganizationContext =>
    organizationOf(ctx.switchToHttp().getRequest()),
);

/** `@OrganizationId() organizationId: string`: its id, which every query of the route filters by. */
export const OrganizationId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string =>
    organizationOf(ctx.switchToHttp().getRequest()).id,
);
