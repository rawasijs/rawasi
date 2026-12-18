The frontends' HTTP client (web and React Native).

- One client, `createHttpClient({ baseUrl, getAccessToken, refresh, getLocale })`: it sends the token and
  `Accept-Language`, does one shared refresh on a 401, and times out.
- Failures are `HttpError` (`isHttpError`): branch on its `code` and show its field errors under
  their fields; never parse a message.
- Screens never call `fetch`: they call the project's `api` client, made once on top of this.
