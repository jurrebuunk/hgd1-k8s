---
icon: lucide/route
---

# Routes and apps

Every public hostname (tunnel `hgd1-apps`,
`infrastructure/cloudflared/config.yaml`) and every app repo. Each hostname
has a proxied CNAME to `464b884a-410d-4066-8946-0532c41f1978.cfargotunnel.com`.

## Public hostnames

| Hostname | To | Notes |
| --- | --- | --- |
| `auth.buunk.org` | Keycloak (`keycloak-service.keycloak:8080`) | Exact `/` and `/realms/hgd1/account…` → 302 to `https://hub.buunk.org/` through `keycloak-root-redirect.keycloak:8080`; `/admin` and `/realms/master` answer 404 |
| `cloudreve.buunk.org` | Cloudreve (`cloudreve.cloudreve:80`) | |
| `files-s3.buunk.org` | Cloudreve's S3 gateway (`s3-gateway.cloudreve:80`) | Only `/cloudreve/…` (the bucket); everything else 404 |
| `hub.buunk.org` | buunk-hub (`hub.hub:80`) | Everything behind its own Keycloak sign-in except `/healthz` (and `/avatars/…` later) |
| `matrix.buunk.org` | HAProxy → Synapse (`ess-synapse.matrix:8008`) | Matrix client and federation API (federation over 443, via `buunk.org/.well-known/matrix/server`); `/_matrix/client/*/login|refresh|logout` → MAS; the admin API `/_synapse/admin` is public on purpose (Element Admin calls it; admin token only) |
| `element-account.buunk.org` | MAS (`ess-matrix-authentication-service.matrix:8080`) | Matrix logins and account page; the admin API `/api/admin` is public on purpose (admin token only) |
| `chat.buunk.org` | Element Web (`ess-element-web.matrix:80`) | |

## Internal hostnames

Over WARP only (tunnel `hgd1-internal`, a hostname route each, no DNS
record), HTTPS through the internal Traefik
([Internal access](../concepts/internal-access.md)).

| Hostname | To | Who | Notes |
| --- | --- | --- | --- |
| `mail.buunk.org` | Cypht (`cypht.cypht:80`) | me | Webmail for Migadu mailboxes; sign in with the mailbox password |
| `bifrost.buunk.org` | Internal Traefik → `dashboard.bifrost:80` | admins | Bifrost dashboard; Keycloak `/admins`, shared Bifrost administrator privileges |
| `ai.buunk.org` | Internal Traefik → `api.bifrost:80` | apps with a key | Bifrost OpenAI-compatible HTTP/SSE API; Bifrost virtual key required. Never publish CLIProxyAPI or Bifrost's loopback listener |
| `brainstem.buunk.org` | Internal Traefik → `brainstem-web.brainstem:80` | admins | Brainstem Web UI; Keycloak login, client roles `brainstem-*` → Brainstem roles |
| `kanban.buunk.org` | Internal Traefik → `kanban-board.hermes-board:80` | admins | Read-only kanban board of every Hermes agent ([`hgd1-hermes`](https://github.com/jurrebuunk/hgd1-hermes) `deploy/board`); Keycloak `/admins` through OAuth2 Proxy |
| `dav.buunk.org` | Internal Traefik → `kanban-board.hermes-board:5232` | people with an app password | CalDAV for phones (Calendar and Reminders): Radicale in front of the kanban board ([`hgd1-hermes`](https://github.com/jurrebuunk/hgd1-hermes) `dav/`); app passwords from the board's "Your phone" page, no Keycloak (CalDAV clients can't do OIDC) |
| `element-admin.buunk.org` | Internal Traefik → `ess-element-admin.matrix:8080` | me | Element Admin for Matrix; it calls the public admin APIs on `matrix.` and `element-account.` |

## Apps

| App | Address | Repo | Pointer | Database | Bucket |
| --- | --- | --- | --- | --- | --- |
| Cloudreve 4.19.1 | <https://cloudreve.buunk.org> | [`hgd1-cloudreve`](https://github.com/jurrebuunk/hgd1-cloudreve) | `apps/cloudreve.yaml` | `cloudreve-db` (2) | `cloudreve` (512 GB) |
| Cypht 2.15.0 | <https://mail.buunk.org> (WARP) | [`hgd1-cypht`](https://github.com/jurrebuunk/hgd1-cypht) | `apps/cypht.yaml` | `cypht-db` (2) | |
| buunk-hub | <https://hub.buunk.org> | [`buunk-hub`](https://github.com/jurrebuunk/buunk-hub) | `apps/hub.yaml` | `hub-db` (2) | `hub-avatars` (later) |
| Bifrost + CLIProxyAPI | <https://bifrost.buunk.org>, API <https://ai.buunk.org/v1> (WARP) | [`hgd1-bifrost`](https://github.com/jurrebuunk/hgd1-bifrost) | `apps/bifrost.yaml` | `bifrost-db` (2), `cliproxyapi-db` (2) | |
| Brainstem | <https://brainstem.buunk.org> (WARP) | [`brainstem`](https://github.com/jurrebuunk/brainstem) (`deploy/`) | `apps/brainstem.yaml` | `brainstem-db` (2) | |
| Matrix (ESS Community 26.11.4) | <https://chat.buunk.org>, `@name:buunk.org` | [`hgd1-matrix`](https://github.com/jurrebuunk/hgd1-matrix) | `apps/matrix.yaml` | `matrix-db` (2): `synapse`, `mas` | `matrix-media` (50 GB) |

## Platform services

| Service | Address | Database |
| --- | --- | --- |
| Keycloak | <https://auth.buunk.org> | `keycloak-db` (3) |
