# @rawasi/react-hooks

List state in the URL, lookups, permission gating.

```bash
pnpm add @rawasi/react-hooks
```

```tsx
const [params, setParams] = useSearchParams();
const list = useListState({
  searchParams: params,
  setSearchParams: setParams,
  filterKeys: ['status'],
});
const lookup = useLookup({
  fetchPage: contactsStore.lookup,
  getId: (c) => c.id,
  includeIds: [form.contactId],
});

<PermissionsProvider permissions={me.permissions}>
  <Can permission="tasks:delete">
    <DeleteButton />
  </Can>
</PermissionsProvider>;
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
