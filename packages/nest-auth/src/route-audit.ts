import { RequestMethod, type INestApplication } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { ModulesContainer } from '@nestjs/core';
import { PERMISSIONS_KEY, PUBLIC_KEY, SKIP_PERMISSION_KEY } from './decorators';

export interface RouteInfo {
  controller: string;
  handler: string;
  method: string;
  path: string;
}

/**
 * Every route that names no permission and is not `@Public()` or `@SkipPermissionCheck()`.
 * Put it in a test that expects `[]`, so a new route without a permission fails CI instead of
 * being refused in production:
 *
 *   expect(routesWithoutPermission(app)).toEqual([]);
 */
export function routesWithoutPermission(app: INestApplication): RouteInfo[] {
  const out: RouteInfo[] = [];
  const has = (key: string, ...targets: object[]) =>
    targets.some((t) => Reflect.getMetadata(key, t) !== undefined);
  for (const module of app.get(ModulesContainer).values()) {
    for (const wrapper of module.controllers.values()) {
      const cls = wrapper.metatype as (new (...args: never[]) => object) | null;
      if (!cls) continue;
      const proto = cls.prototype as Record<string, unknown>;
      const base = String(Reflect.getMetadata(PATH_METADATA, cls) ?? '');
      for (const name of Object.getOwnPropertyNames(proto)) {
        const fn = proto[name];
        if (name === 'constructor' || typeof fn !== 'function') continue;
        const method = Reflect.getMetadata(METHOD_METADATA, fn) as RequestMethod | undefined;
        if (method === undefined) continue;
        if (
          has(PUBLIC_KEY, fn, cls) ||
          has(SKIP_PERMISSION_KEY, fn, cls) ||
          has(PERMISSIONS_KEY, fn, cls)
        )
          continue;
        const sub = String(Reflect.getMetadata(PATH_METADATA, fn) ?? '');
        out.push({
          controller: cls.name,
          handler: name,
          method: RequestMethod[method],
          path: `/${[base, sub].filter((p) => p && p !== '/').join('/')}`.replace(/\/+/g, '/'),
        });
      }
    }
  }
  return out;
}
