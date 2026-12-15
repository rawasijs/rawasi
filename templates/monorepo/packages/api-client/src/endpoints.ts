import type { HttpClient } from '@rawasi/http';
import type {
  CreateRole,
  CreateUser,
  Login,
  LookupQuery,
  LookupRow,
  Me,
  Page,
  PermissionGroup,
  Role,
  RoleOption,
  SearchQuery,
  Session,
  UpdateRole,
  UpdateUser,
  User,
  UserOption,
  UserQuery,
  // rawasi:imports — `pnpm rawasi make:page` adds each page's types above this line
} from '@starter/api-types';

/**
 * Every route the apps call, typed by the API's own document (`@starter/api-types`). A new route
 * is added here once and both apps use it. Paths are relative to the client's base URL (`/api/v1`).
 */
export function createApi(http: HttpClient) {
  return {
    auth: {
      login: (body: Login) => http.post<Session>('auth/login', body, { skipAuth: true }),
      logout: (refreshToken: string) =>
        http.post<void>('auth/logout', { refreshToken }, { skipAuth: true }),
      me: () => http.get<Me>('auth/me'),
    },
    users: {
      list: (query: UserQuery = {}) => http.get<Page<User>>('users', { query }),
      lookup: (query: LookupQuery = {}) => http.get<Page<UserOption>>('users/lookup', { query }),
      get: (id: string) => http.get<User>(`users/${id}`),
      create: (body: CreateUser) => http.post<User>('users', body),
      update: (id: string, body: UpdateUser) => http.patch<User>(`users/${id}`, body),
      remove: (id: string) => http.delete<void>(`users/${id}`),
    },
    roles: {
      list: (query: SearchQuery = {}) => http.get<Page<Role>>('roles', { query }),
      lookup: (query: LookupQuery = {}) => http.get<Page<RoleOption>>('roles/lookup', { query }),
      permissions: () => http.get<PermissionGroup[]>('roles/permissions'),
      get: (id: string) => http.get<Role>(`roles/${id}`),
      create: (body: CreateRole) => http.post<Role>('roles', body),
      update: (id: string, body: UpdateRole) => http.patch<Role>(`roles/${id}`, body),
      remove: (id: string) => http.delete<void>(`roles/${id}`),
    },
    // rawasi:endpoints — `pnpm rawasi make:page` adds each page's routes above this line
    /** Any module's picker (`GET /<resource>/lookup`): 15 a page, `search`, `includeIds`. */
    lookup: (resource: string, query: LookupQuery = {}) =>
      http.get<Page<LookupRow>>(`${resource}/lookup`, { query }),
  };
}

export type Api = ReturnType<typeof createApi>;
