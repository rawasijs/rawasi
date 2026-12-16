---
'create-rawasi': minor
'@rawasi/make': minor
---

`create-rawasi` asks, in a terminal: where the project goes, the name people see, which apps (API +
web + phone, API + web, API + phone, or the API alone), whether to write `apps/api/.env` with fresh
secrets and the first administrator's password, to install the packages and to start a git
repository. Each question has an option for scripts and CI: `--apps`, `--env`, `--install`,
`--git` and `--yes`; without a terminal and those options it makes the same project as before.
The library gains `apps` on `createApp`, `parseApps`, `prepareEnv` and `nextSteps`.

`make:page` writes screens only into the apps a project has (`apps/web`, `apps/mobile`, or both),
and refuses a project with neither.
