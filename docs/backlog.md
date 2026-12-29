# Backlog

Topics we've committed to write about, or want to, but haven't started. A
topic moves from here to the [content strategy's topic table](content-strategy.md#topics)
when its writing starts. Add new ideas at the bottom of "Topics"; keep each
with why it matters, what's open, and what must happen before writing.

## Topics

### Tenants across several clusters

> **Note (foundation drafted):** the *core* model — the same tenant on every
> cluster, from one definition with per-cluster overlays, distributed by
> OpenShift GitOps and by Advanced Cluster Management — is drafted as topic 4,
> posts [7](../07-tenants-across-clusters/post.md) and
> [8](../08-try-it-tenants-across-clusters/post.md), and is being reworked to
> its [story](../07-tenants-across-clusters/story.md). It needs no new
> extension, but the story lists facts engineering must confirm before the
> posts claim them, and it hasn't run on clusters yet. **This entry is the
> remaining, gated part:** carrying a team's slice of a *tool* (Vault, and
> later Argo CD and Grafana) across clusters, which still needs the open
> questions below answered and the extensions tested on two clusters.

**Why:** most platforms run more than one OpenShift cluster, and a common
setup is **one Vault shared by several clusters**. Others run **one Vault per
environment**, such as one for production and one for the rest. Readers will
ask how tenants work in both. Raffaele raised it in his review of post 1, and
post 1 now says it's coming in a later article.

**Scenarios to cover:**

| Scenario | Shape |
|---|---|
| One Vault, several clusters | Every cluster runs Multi-Tenant Operator and the extension, all writing to the same Vault |
| One Vault per environment | Each environment's clusters share their own Vault: production with one, development and staging with another |
| A team on several clusters | The same tenant exists on more than one cluster: does it get one Vault namespace, or one per cluster? |

**Open questions, for engineering to answer first:**

- **Where each cluster's tenants live in Vault.** One parent Vault namespace
  per cluster (the extension's `vco.namespace`, such as `cluster-a/acme`), or
  one shared Vault namespace per tenant across clusters?
- **Name collisions.** Two clusters with a tenant called `acme` would write
  the same Vault namespace and the same policy names. Is that the intended
  "one team, one Vault namespace", or a conflict?
- **Workload login.** Each cluster needs its own Kubernetes auth method,
  because each has its own API server and token reviewer. How are they named
  and kept apart within a tenant's Vault namespace?
- **Who owns shared objects.** If two clusters' Vault Config Operators manage
  the same objects, their drift correction would fight. Which cluster owns
  what?
- **Sharing between tenants** on different clusters: does the shared Vault
  namespace still work?
- **People's sign-in:** one OIDC login per tenant regardless of cluster, or
  one per cluster?

**Before writing:** engineering confirms the design, the extension supports
it, and its tests cover at least two clusters against one Vault. Then the
topic follows the usual pattern: an explainer, a tutorial on two clusters,
and a video.

**Status:** idea. Promised in post 1.

### Tenants and Vault Community: a different isolation model

**Why:** Vault Community has no namespaces, so tenancy works differently: a
mount, policies and login roles per tenant, in one shared namespace. Many
readers run Community. The `mto-sales` deck `/vault-community` and the
`mto-extension-vault-community` repository cover the design.

**Before writing:** check the Community extension is built and tested to
the same level as the Enterprise one.

**Status:** idea.

### The same tenant in more tools

**Why:** the series' larger point is that one tenant reaches every tool.

**Started:** Grafana, as an organization per tenant on one shared Grafana
(topic 5, posts [9](../09-tenants-and-grafana/post.md) and
[10](../10-try-it-tenants-and-grafana/post.md)), and Quay, as an
organization per tenant on one shared Quay (topic 6,
[post 11](../11-tenants-and-quay/post.md)). Quay's extension is designed,
not built, so its explainer is a gated draft and it has no tutorial yet.

**Before writing the next one:** pick the tool by what's built and tested,
using `mto-sales` `docs/extensions-backlog.md`.

**Status:** two started; the rest are ideas.

### Tenant telemetry behind one Grafana: Loki, Mimir and Tempo

**Why:** post 9 gives each tenant an organization, a sign-in and dashboards
on one shared Grafana. The other half of the story is the data: each tenant
reaching only its own logs, metrics and traces, with gateways that check
every write and every query. Post 9 says it's covered in a later article.

**Before writing:** a public install path for the gateways and the
collector configuration, and a decision on which signals the tutorial
carries. The `mto-sales` deck `/grafana-oss` and the Multi-Tenant Operator
docs (Grafana stack) are the sources.

**Status:** idea. Promised in post 9.

### Ansible Automation Platform and Multi-Tenant Operator: better together

**Why:** customers, and sometimes Red Hat's own field, see Ansible Automation
Platform (AAP) and Multi-Tenant Operator as competing "multi-tenant
platforms". They work at different layers. AAP's multi-tenancy is *who may
automate what*: organizations, teams, credentials. Multi-Tenant Operator's is
*what a team owns on the platform*: namespaces, quotas, access, costs, and
its slice of every tool. AAP runs a workflow once when triggered;
Multi-Tenant Operator reconciles continuously. Together: **AAP is the front
door, Multi-Tenant Operator is the floor.**

**The story:**

- **Front door:** a request in ServiceNow goes to an AAP workflow. AAP does
  the work outside the cluster (directory groups, DNS, firewall, CMDB) and
  opens a pull request that adds or changes the `Tenant`.
- **Floor:** once merged, Multi-Tenant Operator creates the team's
  namespaces, quotas and access, and its slice of Vault, Argo CD and
  Grafana, and keeps them right from then on.
- **Back to the door:** Event-Driven Ansible reacts when the tenant is ready,
  and AAP closes the ticket and updates the CMDB.
- **Possible extension:** each tenant gets its own AAP organization and team,
  so teams run their own automation within their own boundary. An idea, not
  built.

**Pieces:** a deck in `mto-sales` (`/aap`), then an explainer and a tutorial
here: an AAP workflow that opens the `Tenant` pull request, and
Event-Driven Ansible reacting when the tenant is ready.

**Before writing:**

- Feedback on the deck from an AAP expert who knows Multi-Tenant Operator.
- Check with Raffaele how Red Hat's field frames AAP's multi-tenancy, and
  whether Red Hat would co-author a "better together" article.
- For the tutorial: the AAP version, the collections it uses
  (`kubernetes.core`, `servicenow.itsm`), and a run end to end.

**Status:** deck in progress.

### A dedicated ingress for a tenant (ingress sharding)

**Why:** on OpenShift every tenant's traffic goes through one shared router:
the same router pods, the same domain, the same load balancer address. A few
tenants need their own. The pull is concrete: a dedicated address for
firewall allow-lists, their own domain and certificate, router compute that
a noisy neighbour can't exhaust, and dedicated nodes for regulated
workloads.

**The idea:** OpenShift already shards ingress. An `IngressController`
selects namespaces by label, and Multi-Tenant Operator already labels every
tenant namespace with `stakater.com/tenant`, so the tenant is the shard key
and a new namespace joins its shard without anyone editing the controller.
The mechanism is nearly free. The economics and the enforcement are the
design.

**What a post would have to say plainly:**

| Point | Detail |
|---|---|
| Opt-in, never for every tenant | A shard with its own load balancer is a cloud load balancer per tenant, plus two router pods, DNS and a certificate. Forty tenants would be forty load balancers. Most tenants stay on the shared router |
| What a shard adds, and what it doesn't | The shared router already isolates routes and does TLS per route. A shard adds a dedicated address, domain and certificate, dedicated compute, and dedicated placement. Pitch those, not "isolation" |
| A shard routes, it doesn't enforce | Sharding selectors are inclusive: the default router still admits the tenant's routes unless it's restricted. A real boundary needs admission control that keeps a tenant's routes on its own domain and shard, or a restricted default router. That has to ship with the feature, not be hand-written per tenant |
| Who owns what | The `IngressController` is cluster-scoped, so the platform provisions it when a tenant opts in; the tenant owns its routes |

**Open design forks,** from the `mto-sales` deck `/ingress-sharding`:

- **The load-balancer model:** a dedicated cloud load balancer per tenant
  (clean, costly, bound by account quotas), one shared load balancer split
  by host (cheaper, but no dedicated address), or node ports or host
  networking on dedicated nodes for on-premises clusters.
- **An extension or part of the tenant:** the other extensions give a tenant
  a scoped login to a tool. Ingress is a slice of infrastructure, closer to
  quota and network policy, so it may belong in the `Tenant` itself.
- **Routes or Gateway API:** routes and sharding are where customers are
  today; Gateway API is where OpenShift is heading. Decide the relationship
  on purpose, so there aren't two overlapping stories.

**Before writing:** nothing is built or decided. First a real user story
(who is asking, and for which of the four pulls), then the load-balancer
cost on the target platform, a measured ceiling for shards per cluster, and
the three forks settled. Then an extension or feature that is built and
tested. Only then an explainer and a tutorial, and Raffaele's view on where
Red Hat is steering customers between routes and Gateway API.

**Status:** idea, parked until there is a design.

### A tool instance per tenant: Grafana, Argo CD and others

**Why:** the series tells the shared-instance story first: one Grafana, one
Argo CD, one Quay, with the tenant boundary carried into each. Some tenants
need what a shared instance can't give them: their own plugins or sign-in
provider in Grafana, their own Argo CD control plane, their own upgrade
schedule. An instance per tenant, opt-in, is the answer for those few, and
it costs an instance to run and upgrade for each.

**What's parked here:**

| Topic | Shape |
|---|---|
| A Grafana instance per tenant | Opt-in, alongside the shared Grafana with an organization per tenant |
| An Argo CD instance per tenant | Opt-in, alongside the shared Argo CD with an AppProject per tenant |
| The same for other tools | Only where a shared instance has a limit a tenant actually hits |

**How a post would frame it:** shared first, dedicated when a named limit is
hit. Each post says which limits those are, so readers don't reach for an
instance per tenant by default.

**Before writing:** both designs are drafts. Each needs to be built and
tested, and the shared-instance articles for the same tool published first
(posts 5 and 6 for Argo CD, 9 and 10 for Grafana).

**Status:** parked.

## Open decisions

None open. Decided:

- **"Extension", not "integration"** (2026-10-25). The posts say "the Vault
  Enterprise extension for Multi-Tenant Operator", and keep doing so; see
  [CLAUDE.md](../CLAUDE.md).
