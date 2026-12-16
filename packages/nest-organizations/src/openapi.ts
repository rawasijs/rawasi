import { OPENAPI_PERMISSIONS_EXTENSION } from '@rawasi/nest-auth';
import { DEFAULT_ORGANIZATION_HEADER } from './access';

type Operation = Record<string, unknown> & { security?: Record<string, string[]>[] };

interface OpenApiDocument {
  paths?: Record<string, Record<string, unknown> | undefined>;
  components?: { securitySchemes?: Record<string, unknown> };
}

const METHODS = ['get', 'put', 'post', 'delete', 'patch', 'options', 'head', 'trace'];

/** The security scheme `documentOrganizationHeader` adds. */
export const OPENAPI_ORGANIZATION_SCHEME = 'organization';

/**
 * Marks the routes that act in an organization in an OpenAPI document (those whose
 * `x-permissions` name an organization key): the organization header becomes a security scheme
 * they need beside the token, so Swagger UI asks for it once with the token, and tools reading
 * the document (MCP) know to send it. Changes the document and returns it.
 */
export function documentOrganizationHeader<D extends { paths?: object; components?: object }>(
  doc: D,
  organizationKeys: readonly string[],
  header = DEFAULT_ORGANIZATION_HEADER,
): D {
  const document = doc as OpenApiDocument;
  const keys = new Set(organizationKeys);
  document.components ??= {};
  document.components.securitySchemes ??= {};
  document.components.securitySchemes[OPENAPI_ORGANIZATION_SCHEME] = {
    type: 'apiKey',
    in: 'header',
    name: header,
    description: 'The organization the request acts in (its id)',
  };
  for (const item of Object.values(document.paths ?? {})) {
    for (const method of METHODS) {
      const operation = item?.[method] as Operation | undefined;
      const permissions = operation?.[OPENAPI_PERMISSIONS_EXTENSION] as
        { all?: string[]; any?: string[] } | undefined;
      const named = [...(permissions?.all ?? []), ...(permissions?.any ?? [])];
      if (!operation || !named.some((k) => keys.has(k))) continue;
      const security = operation.security?.length ? operation.security : [{}];
      operation.security = security.map((s) => ({ ...s, [OPENAPI_ORGANIZATION_SCHEME]: [] }));
    }
  }
  return doc;
}
