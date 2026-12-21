# @rawasi/http

The frontend HTTP client, for the browser and React Native: the token, one shared refresh on 401, `Accept-Language`, timeouts, errors with their codes and fields.

```bash
pnpm add @rawasi/http
```

```ts
export const http = createHttpClient({
  baseUrl: '/api',
  getAccessToken: () => auth.token,
  // Called once for all parallel 401s. Null, or a refusal, ends the session; a temporary failure
  // (no network, a 429, a 502) keeps it.
  refresh: () => auth.refresh(),
  onSessionExpired: () => auth.signOut(),
  getLocale: () => i18n.language as Locale,
});
const page = await http.get<Paginated<Task>>('/tasks', { query: listState.query });
// failures are HttpError: e.code, e.fieldErrors, e.requestId, e.isTemporary (worth trying again)
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
