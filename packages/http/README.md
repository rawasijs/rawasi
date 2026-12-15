# @rawasi/http

The frontend HTTP client, for the browser and React Native: the token, one shared refresh on 401, `Accept-Language`, timeouts, errors with their codes and fields.

```bash
pnpm add @rawasi/http
```

```ts
export const http = createHttpClient({
  baseUrl: '/api',
  getAccessToken: () => auth.token,
  refresh: () => auth.refresh(), // called once for all parallel 401s
  onSessionExpired: () => auth.signOut(),
  getLocale: () => i18n.language as Locale,
});
const page = await http.get<Paginated<Task>>('/tasks', { query: listState.query });
// failures are HttpError: e.code, e.fieldErrors, e.requestId
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
