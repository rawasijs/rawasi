The frontends' HTTP client (web and React Native).

- One client, `createHttpClient({ baseUrl, getAccessToken, refresh, getLocale })`: it sends the token and
  `Accept-Language`, does one shared refresh on a 401, and times out.
- Failures are `HttpError` (`isHttpError`): branch on its `code` and show its field errors under
  their fields; never parse a message.
- `error.isTemporary`: no network, a timeout, a 429 or a 5xx. Offer to try again; never sign the
  person out for one (the client keeps the session when a refresh meets it).
- Screens never call `fetch`: they call the project's `api` client, made once on top of this.
