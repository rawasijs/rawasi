React hooks the web apps share.

- `useListState({ searchParams, setSearchParams, filterKeys })`: a list's page, search and filters
  live in the address, so a link or a reload keeps them; the API filters, never the screen.
- `useLookup(...)` for a picker: 15 at a time, search, load more, `includeIds` so the chosen value
  shows on an edit form.
- `useDebouncedValue` before asking the server as someone types.
- `PermissionsProvider` / `useCan()` / `<Can>` hide what the API would refuse; the API still
  decides.
