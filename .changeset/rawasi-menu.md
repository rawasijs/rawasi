---
'@rawasi/make': minor
---

`rawasi` alone, in a terminal, asks what to make (a module, its screens, a background job, taking a
module out) and each generator's input one question at a time: a module's fields with their type,
Arabic label and whether they may be empty, a ref's module, an enum's values. It shows the same as
a command, then offers to apply the migration, update the apps' types and write the screens at
once. New exports for the questions: `fieldToken`, `fieldsText`, `fieldNameProblem`,
`enumValues`, `labelsText`, `FIELD_TYPE_HINTS`, `apiRoot` and `apiModules`.
