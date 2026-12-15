# @rawasi/cache

Redis cache namespaces and locks.

```bash
pnpm add @rawasi/cache
```

```ts
const cache = new Cache({ redis, prefix: 'acme' });
const perms = cache.namespace('permissions', 5 * 60_000);
await perms.getOrSet(userId, () => loadPermissions(userId)); // one load per key, fails open
await perms.invalidateAll();
await new RedisLock(redis).withLock('nightly-sync', 10 * 60_000, runSync); // one instance runs it
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
