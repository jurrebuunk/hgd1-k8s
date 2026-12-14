---
icon: lucide/layout-grid
---

# Hosted applications

Everything that runs on k3s and that I have to keep up to date, in one
list. It's split in two: the **platform** from this repo (what every app
needs) and the **applications**, which each live in their own repo and
only use the platform.

Checked against the live cluster on 2026-11-30. To check it again:

```sh
kubectl get kustomizations -A          # every Flux source applied?
kubectl get pods -A | grep -v Running  # anything not running?
kubectl get deploy,sts,ds -A -o wide   # images and versions
kubectl get clusters.postgresql.cnpg.io -A
```

!!! cluster "Underneath: the hosts and the k3s nodes"

    NixOS, Ceph, S3, the microVMs, k3s itself and `clusterd` come from
    `nix-hgd1-cluster` and are listed in the cluster docs.

    [Host services](https://jurrebuunk.github.io/nix-hgd1-cluster/reference/host-services/){ .md-button }

## At a glance

| Group | Repo | How it updates | Count |
| --- | --- | --- | --- |
| [Platform](#platform) | `hgd1-k8s` | Edit the version in this repo, push; Flux applies it | 12 components |
| [Applications](#applications) | One repo per app | Bump the image in its `deploy/`, push | 6 apps |

## Platform

Shared components every app relies on, from this repo. Flux applies them
in the layers `infrastructure` → `config` → `platform`. If one breaks, the
apps on top break with it, so update one at a time. Chart versions and
files are in [Components](components.md).

| Component | Namespace | Version | Folder |
| --- | --- | --- | --- |
| Flux | `flux-system` | helm-controller v1.6.5, kustomize-controller v1.9.6 | `clusters/hgd1/flux-system` |
| cert-manager | `cert-manager` | v1.21.3 | `infrastructure/cert-manager` |
| Tunnel `hgd1-apps` (public) | `cloudflared` | 2026.10.7 | `infrastructure/cloudflared` |
| Tunnel `hgd1-internal` (WARP) | `cloudflared-internal` | 2026.10.7 | `infrastructure/cloudflared-internal` |
| Traefik, class `internal` | `traefik-internal` | v3.7.18 | `infrastructure/traefik-internal` |
| CloudNativePG + Barman Cloud plugin | `cnpg-system` | 1.30.1, plugin v0.16.0 | `infrastructure/cloudnative-pg` |
| PostgreSQL, one cluster per app | per app | 18.6 (CloudNativePG's default image) | `components/postgres` |
| local-path provisioner | `local-path-storage` | v0.0.37 | `infrastructure/local-path` |
| metrics-server | `kube-system` | v0.9.0 | `infrastructure/metrics-server` |
| Pod monitoring: vmagent, kube-state-metrics, Vector | `monitoring` | v1.155.0, v2.20.0, 0.61.0 | `infrastructure/monitoring` |
| Keycloak + operator (`auth.buunk.org`) | `keycloak` | 26.8.2 | `infrastructure/keycloak-operator`, `platform/keycloak` |

## Applications

The things people actually use. Each has its own repo with a `deploy/`
folder; `apps/` in this repo only holds a pointer to it. Updating an app
means changing its repo, not this one.

| App | Address | Access | Repo | Image | Database |
| --- | --- | --- | --- | --- | --- |
| **Cloudreve**, file storage | [`cloudreve.buunk.org`](https://cloudreve.buunk.org) | Public, Keycloak login | [`hgd1-cloudreve`](https://github.com/jurrebuunk/hgd1-cloudreve) | own build `4.19.1-oidc.2` (upstream 4.19.1 + patches) | `cloudreve-db`, S3 bucket `cloudreve` |
| **buunk-hub**, the people hub | [`hub.buunk.org`](https://hub.buunk.org) | Public, Keycloak login | [`buunk-hub`](https://github.com/jurrebuunk/buunk-hub) | own code `0.8.0` | `hub-db` |
| **Cypht**, webmail | [`mail.buunk.org`](https://mail.buunk.org) | WARP only, admins | [`hgd1-cypht`](https://github.com/jurrebuunk/hgd1-cypht) | upstream `cypht/cypht:2.15.0` | `cypht-db` |
| **Bifrost + CLIProxyAPI**, subscription AI gateway | [`bifrost.buunk.org`](https://bifrost.buunk.org), API [`ai.buunk.org/v1`](https://ai.buunk.org/v1) | WARP only, Keycloak admins | [`hgd1-bifrost`](https://github.com/jurrebuunk/hgd1-bifrost) | Bifrost `v2.7.0`, CLIProxyAPI `v8.1.8` | `bifrost-db` (2), `cliproxyapi-db` (2) |
| **Brainstem**, decision runtime and Web UI | [`brainstem.buunk.org`](https://brainstem.buunk.org) | WARP only, Keycloak `brainstem-*` roles | [`brainstem`](https://github.com/jurrebuunk/brainstem) (`deploy/`) | own chart and image `2.2.0` | `brainstem-db` (2) |
| **Matrix** (ESS Community), chat for `@name:buunk.org` | [`chat.buunk.org`](https://chat.buunk.org), server `matrix.buunk.org`, Element Admin `element-admin.buunk.org` (WARP) | Public, own Matrix accounts (MAS, made with `mas-cli`) | [`hgd1-matrix`](https://github.com/jurrebuunk/hgd1-matrix) | chart `matrix-stack 26.11.4`; own Synapse build `1.166.0-s3.1` (ESS Synapse + S3 provider) | `matrix-db` (2), S3 bucket `matrix-media` |
| **gonic**, music streaming (Subsonic) | [`music.buunk.org`](https://music.buunk.org) | WARP only (admins, family), gonic's own accounts | [`hgd1-gonic`](https://github.com/jurrebuunk/hgd1-gonic) | upstream `sentriz/gonic:v0.23.0` | SQLite → Litestream, S3 bucket `gonic` |

What to watch per app:

- **Matrix**: a new chart version may bring a new Synapse; rebuild
  `image/` on that Synapse (`image/VERSION` `<synapse>-s3.N`) and pin it in
  `deploy/release.yaml` together with the chart. `serverName` can never
  change.
- **Cloudreve**: a new upstream release means rebasing the patches in
  `image/`, bumping `image/VERSION` (`4.19.1-oidc.N`) and pinning the new
  digest in `deploy/`. Browsers reach its bucket through
  `files-s3.buunk.org`.
- **buunk-hub**: my own Go code. Release by bumping `VERSION`, then pin the
  new tag and digest in `deploy/hub.yaml`.
- **Cypht**: upstream image, no fork. Bump the tag and digest in
  `deploy/cypht.yaml` and check that the `keycloak_login` module still works.
- **gonic**: upstream image, no fork. Bump the tag and digest in
  `deploy/gonic.yaml`. The library is a copy of Cloudreve's `Music/Albums`
  (WebDAV, every 5 minutes); the database is SQLite, streamed to S3 by
  Litestream.

- **Bifrost**: both app Deployments and databases are healthy, first backups are
  complete, and ingress/TLS/authentication checks pass over WARP (hostname routes
  on `hgd1-internal`). The hub card uses `internal: true` and role
  `bifrost/bifrost-admin`. Next: connect subscription accounts and verify
  billing/streaming; no provider accounts are connected yet. Keep the Bifrost
  encryption key stable. Init containers wait for the databases before app startup.
- **Brainstem**: my own product; its chart is published on every release.
  Upgrade by bumping the chart version in `deploy/release.yaml`. The
  pipeline config lives in its database and is edited in the Web UI. One
  core holds the Laya model (~1.5 GB, an image volume).

### Not running yet

| App | Repo | State |
| --- | --- | --- |
| lab-console, the web UI (`lab.buunk.org`) | [`lab-console`](https://github.com/jurrebuunk/lab-console) | Planned. The `clusterd` namespace exists but is empty. See [Web UI](../concepts/web-ui.md). |

## Keeping this page right

This page is a snapshot. When an app is added or removed, update the
table here in the same change. The live sources of truth are:

- the platform: `infrastructure/`, `config/` and `platform/` in this repo
- the apps: `apps/*.yaml`, one file per app

## Related

- [Components](components.md) · [Routes and apps](routes.md) ·
  [Build an app](../how-to/build-an-app.md)
