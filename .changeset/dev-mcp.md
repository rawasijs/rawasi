---
'@rawasi/make': minor
---

`rawasi mcp`: the project's own MCP server on stdio, for the AI coding tools working on it, read
only:

- `project_info`: the features, apps and package versions, the settings' names, never their values;
- `list_routes` and `route_details`: the API's routes with their permissions, inputs and answers;
- `database_schema`, and `database_query`: one statement on the development database, in a
  read-only transaction, 5 s and 100 rows at most;
- `permissions` and `error_codes`;
- `package_docs`: the installed @rawasi packages' docs and guidelines at their versions.

`ai:install` registers it for Claude Code (`.mcp.json`), Cursor (`.cursor/mcp.json`) and Copilot in
VS Code (`.vscode/mcp.json`), keeping the other servers there.
