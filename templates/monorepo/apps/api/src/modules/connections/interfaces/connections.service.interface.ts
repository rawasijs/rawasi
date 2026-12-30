import type { Principal } from '@rawasi/nest-auth';
import type { ListQuery, LookupQueryDto, SearchPaginationQueryDto } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type {
  ConnectInfoDto,
  ConnectionDto,
  ConnectionLookupDto,
  ConnectionMadeDto,
  CreateConnectionDto,
  UpdateConnectionDto,
} from '../dto/connection.dto';
import type { ApiReferenceDto, ConnectionCallDto, ConnectionCallQueryDto } from '../dto/api.dto';
import type { Holder } from './connections.repository.interface';

export const CONNECTIONS_SERVICE = Symbol('CONNECTIONS_SERVICE');

/** Each works in one scope (`scope.ts`): it sees, gives and ends nothing of another. */
export interface IConnectionsService {
  info(scopeId: string, me: Principal): Promise<ConnectInfoDto>;
  list(
    scopeId: string,
    me: Principal,
    q: ListQuery<SearchPaginationQueryDto>,
  ): Promise<Paginated<ConnectionDto>>;
  /** A picker of them; those it names may have ended since. */
  lookup(scopeId: string, q: ListQuery<LookupQueryDto>): Promise<Paginated<ConnectionLookupDto>>;
  get(scopeId: string, me: Principal, id: string): Promise<ConnectionDto>;
  /** What the programs asked for, the last first. */
  calls(
    scopeId: string,
    q: ListQuery<ConnectionCallQueryDto>,
  ): Promise<Paginated<ConnectionCallDto>>;
  /** The routes a program with a key may call. */
  reference(scopeId: string): ApiReferenceDto;
  openApi(scopeId: string): object;
  /** A connection with a key of its own, shown this once. */
  create(scopeId: string, me: Principal, dto: CreateConnectionDto): Promise<ConnectionMadeDto>;
  update(
    scopeId: string,
    me: Principal,
    id: string,
    dto: UpdateConnectionDto,
  ): Promise<ConnectionDto>;
  /** Ends it: its program is refused from the next call. */
  end(scopeId: string, id: string): Promise<void>;
  /** What this person holds there, once they may give a program these permissions; refused if not. */
  granting(scopeId: string, me: Principal, permissions: readonly string[]): Promise<Holder>;
  /** What is spent, or never came to anything. */
  tidy(): Promise<number>;
}
