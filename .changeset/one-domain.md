---
'create-rawasi': minor
---

The site and the app on one domain: `example.com` and `example.com/admin`. `pnpm prod:init` takes the same domain for both and writes `APP_PATH=/admin` in `deploy/.env`; from it the app is built for that path, the links in emails open there, and Caddy reads `deploy/Caddyfile.one-domain`. Two domains stay as they were, and stay the better choice: on one, the scripts the site loads run where the browser keeps the team's sign-in (the deployment guide says how to move from one to the other).

- **`/admin` is the app's:** the CMS gives no page that address.
- **`HOST`:** the address the API listens on, for a server without Docker (`127.0.0.1` behind nginx).
- **The app asks search engines to leave it out** of their results.
