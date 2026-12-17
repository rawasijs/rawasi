---
'@rawasi/make': minor
---

`make:page` picks a person (`ref:users`) among the organization's members: the form's picker reads
`GET /members/lookup`, which answers with the person's id, now that the starter keeps every account
under `/platform/users`.
