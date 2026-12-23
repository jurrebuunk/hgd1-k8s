---
icon: lucide/shield-check
---

# Internal access

Apps that aren't public, reachable from anywhere over WARP, under normal
`buunk.org` names with HTTPS. A second Cloudflare Tunnel in the cluster
carries them; Cloudflare only sends traffic there from WARP clients that a
Gateway rule lets through. No VLAN, router rule or load balancer address is
involved, so the strict VLANs stay as they are.

!!! info "At a glance"

    **Status** <span class="status">Running</span> · **Sign-in** one-time PIN (me) or Keycloak (`warp` role) · **Tunnel** `hgd1-internal`
    (`46adc72d-f011-4a1d-b7fd-b4c22f3a8447`) · **Ingress class** `internal`
    · **How-to** [Publish an internal app](../how-to/publish-an-internal-app.md)
    · **Roadmap** [step 10](../reference/roadmap.md#10-internal-apps-over-warp)

## Overview

```mermaid
flowchart LR
  dev[Laptop<br/>WARP] --> gw[Cloudflare Gateway<br/>allow / block per person]
  gw -- "brainstem.buunk.org<br/>hostname route" --> cfd[cloudflared<br/>hgd1-internal, 2 pods]
  cfd -- "CoreDNS: name → Traefik" --> tr[Traefik internal<br/>ClusterIP, TLS, HSTS]
  tr --> svc[App Service]
  gw -- "10.10.0.0/16<br/>virtual network hgd1-admin" --> adm[cloudflared hgd1-admin<br/>on the hosts]
```

## How it works

### Names

Each internal app has a **hostname route** in Cloudflare
(`brainstem.buunk.org` → tunnel `hgd1-internal`) and **no public DNS record**.
On WARP, Cloudflare answers the name with an address from its own range
(`172.64.128.0/20`) and sends the connection to the tunnel; everywhere else
the name doesn't exist. Public and internal apps share `buunk.org`; there
is never a route for `*.buunk.org`, which would take the public apps and
the older hostnames for everyone on WARP. A hostname route also matches its
subdomains (`x.brainstem.buunk.org`).

Inside the cluster `cloudflared` looks the name up again: CoreDNS
(`infrastructure/coredns/coredns-custom.yaml`) rewrites each internal name to
the internal Traefik's Service, so one line per app.

### HTTPS

A hostname route passes the connection through unchanged, so the cluster
does TLS, not Cloudflare. The internal Traefik (`infrastructure/traefik-internal/`,
ClusterIP only) serves the app's certificate, redirects HTTP to HTTPS and
adds HSTS for a year. Certificates are Let's Encrypt, one per app, from
cert-manager over DNS-01 on Cloudflare (`config/cert-manager/`); not a
wildcard, because `_acme-challenge.buunk.org` already points at acme-dns for
something else. Every certificate appears in public certificate logs, so the
app names are visible there, not reachable.

### Who gets in

Gateway network rules, in order (Zero Trust → Traffic policies → Network):

| # | Rule | Traffic | Who |
| --- | --- | --- | --- |
| 500 | Block | Storage `10.10.30.0/24` | everyone |
| 1000 | Allow | `10.10.0.0/16` | Keycloak group `admins`, or my email (one-time PIN fallback) |
| 1100 | Allow | Everything leaving through a tunnel | Keycloak group `admins`, or my email |
| 1950 | Allow | `10.10.20.51` port 25565 through a tunnel (Minecraft and Plasmo Voice, `mc.buunk.org`) | Keycloak role `minecraft` |
| 2000 | Block | `10.10.0.0/16` | everyone else |
| 2050 | Allow | Everything leaving through a tunnel | Keycloak group `family` |
| 2100 | Block | Everything leaving through a tunnel | everyone else |

The identity of rules 1000 and 1100:

```text
identity.email == "jurrebuunk@gmail.com" or any(identity.oidc_claims[*] == "groups=admins")
```

Rule 2050 comes after 2000, so `family` reaches every internal app but never
the site. Rule 1950 sits above 2000 on purpose: for a hostname route Gateway
matches the address the tunnel resolved the name to, so a name that points
at the site (`mc.buunk.org` → `10.10.20.51`) is caught by 2000. Names that
point at the internal Traefik (a cluster address) are not. Rule 1950 names no group: it checks the client role `minecraft`
(`any(identity.oidc_claims[*] == "roles=minecraft")`), and the realm decides
which groups have it (`admins`, `family`, `friends`). That is the pattern for
anything new: who gets in is decided in Keycloak, Cloudflare only checks the
role. The apps still do their own login (Cypht and Bifrost only let
`admins` in). Rule 2100 is the default deny for internal apps. To open an
app to `friends`, give the app a client role on `cloudflare-zero-trust` in
the realm, map the groups to it there, and add one allow rule above 2100 on
the hostname and that role:

```text
traffic:  net.sni.host == "notes.buunk.org"
identity: any(identity.oidc_claims[*] == "roles=notes")
```

The tunnel rules match on *Traffic
destination: Cloudflare Tunnel* (`net.offramp.type`), not on the
`172.64.128.0/20` addresses: Gateway evaluates network rules after it has
mapped those back, so a rule on them never matches. The tunnel selector
also covers plain HTTP. Rules for other people per app use the hostname
(`net.sni.host`, HTTPS only).

### Signing in to WARP

Devices enrol at `https://buunk.cloudflareaccess.com/warp` (team `buunk`),
with two login methods:

| Login method | Policy on the WARP enrolment app | For |
| --- | --- | --- |
| buunk (Keycloak) | *Allow buunk accounts with role warp*: claim `roles` contains `warp`, login through Keycloak, my email excluded | Day to day: `admins` (me as `jurre@buunk.org`: the site and every internal app) `family` (internal apps) and `friends` (only what a role opens, such as Minecraft) |
| One-time PIN | *Allow Jurre (one-time PIN only)*: my email, and the login must be the PIN | Fallback when Keycloak or k3s is down: Gateway allows my email everything `admins` gets |

Why the exclusion: the fallback rules go by email, and people can change
their own email in Keycloak. Without it, a Keycloak account set to my email
would enrol as me and reach `10.10.0.0/16`. Keycloak runs in k3s, so admin
access through it depends on the cluster; that is what the PIN is for.

Gateway sees the claims `roles` and `groups` of the Keycloak login
(`identity.oidc_claims`). A group change counts after the person signs in
to WARP again (Re-authenticate in the client). Someone enrolled through
Keycloak reaches the internal apps with `family` (rule 2050), the site too
with `admins` (rule 1000), Minecraft with the role `minecraft` (rule 1950),
and nothing else (rules 2000, 2100).

To let someone in: put them in `family` in Keycloak; they install the
Cloudflare One client, enter team `buunk`, and choose **buunk (Keycloak)**.
To remove them: take them out of the group and revoke their device in Zero
Trust → Devices.

### Admin only when needed

The site route `10.10.0.0/16` (tunnel `hgd1-admin`) is in its own virtual
network, `hgd1-admin`. The WARP client stays connected all day on
`default`; switch to manage the site:

| | `default` | `hgd1-admin` |
| --- | --- | --- |
| Internal apps | ✓ | ✓ |
| Public apps | ✓ | ✓ |
| SSH, `*.lan.buunk.org`, kubectl, labctl | – | ✓ |

Hostname routes don't belong to a virtual network, so internal apps work
on both. Switching drops open connections through WARP.

```sh
warp-cli vnet                                         # list, and which is selected
warp-cli vnet 84c40b26-4fac-4131-a48a-9db3ca63267c    # hgd1-admin
warp-cli vnet 21a5b1d6-194b-4826-963d-d3352e64dfe5    # default
```

### Device profiles

Split Tunnels decide what goes through WARP at all. The **Default** profile
includes `10.10.0.0/16` and the team domain. **Home PC** (above Default)
is for my Windows PC at home: local traffic and the internet go out
directly; only the internal apps go through Cloudflare.

| Profile | Matches | Split Tunnels (Include) |
| --- | --- | --- |
| Home PC | Keycloak group `home-pc` (claim `groups`) and Windows | `172.64.128.0/20`, `2606:4700:cf1::/48` (hostname routes), `buunk.cloudflareaccess.com` |
| Default | everyone else | `10.10.0.0/16`, `buunk.cloudflareaccess.com` |

Other settings of Home PC are copied from Default, with the same local
domain fallback (`lan.buunk.org` → `10.10.20.1`). Device profiles can't read the claim
`roles` (Gateway rules can), so the profile matches the group `home-pc`, which
grants the role `cloudflare-zero-trust/home-pc`. Only I am in it (admin console
→ Groups); it counts after signing in to WARP again. Home PC has no
`10.10.0.0/16`, so it stays on the virtual network `default`.

## Configuration

| Piece | Where |
| --- | --- |
| Tunnel, `warp-routing` | `infrastructure/cloudflared-internal/` (credentials sops) |
| Internal Traefik | `infrastructure/traefik-internal/release.yaml` (chart 42.4.0) |
| Name → Traefik | `infrastructure/coredns/coredns-custom.yaml` |
| Certificate issuers | `config/cert-manager/clusterissuers.yaml`; token `config/cert-manager/cloudflare-dns-token.sops.yaml` (the S3 endpoint's DNS token, for now) |
| Hostname routes, Gateway rules, virtual networks, device profiles | Zero Trust dashboard (or the API) |
| Group and role `home-pc` (device profile Home PC) | `platform/keycloak-realm/hgd1.yaml`; membership in the admin console |

## Troubleshooting

| You see | Likely cause and fix |
| --- | --- |
| Name doesn't resolve | WARP off, or no hostname route for it; `getent hosts <name>` should give `172.64.x.x` |
| Connection refused or times out | Gateway blocks it (rule 2100, check your allow rule), or `cloudflared` in `cloudflared-internal` is down |
| 404 from Traefik | No Ingress with `ingressClassName: internal` for that host, or the CoreDNS line is missing |
| Certificate warning | The certificate isn't issued yet (`kubectl -n <ns> get certificate`), or it's still the staging issuer |
| SSH or `lan.buunk.org` doesn't work | You're on `default`; switch to `hgd1-admin` |
