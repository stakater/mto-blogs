# One tenant, one API gateway, with the checks built in

<!--
Outlet: Red Hat Developer (explainer), then the Stakater blog, canonical link back.
Its tutorial is post 13, "Hands-on: an API gateway for each tenant on OpenShift Service Mesh".
Authors: to agree for this topic.
Target: 1,500 to 2,000 words.
Title options:
  - One tenant, one API gateway, with the checks built in
  - An API gateway for every team, with no security settings to get wrong
  - Every team its own API gateway on OpenShift Service Mesh
Screenshots: four, reused from the tutorial's validation run. The list, with
highlights, is in ../13-try-it-tenant-api-gateways/screenshots/README.md.
-->

A platform team runs OpenShift for forty application teams. Many of them
publish APIs to callers outside the cluster: a partner, a mobile app,
another department. Every one of those APIs needs the same things in front
of it. Check the caller's token. Check that this caller may use this API.
Limit how fast it calls. Then pass the call to the right service, and to
nothing else.

Red Hat OpenShift Service Mesh 3 and the Kubernetes Gateway API make every
one of those parts possible. But nothing turns "a team" into "a gateway". So
each team copies a gateway chart into its own repository, and fills in a
values file. The token check, the allowed APIs and the rate limit are
switches in that file, and nothing checks them.

This article shows a different approach, built on Multi-Tenant Operator. You
define each team once, on the cluster, as a **tenant**, and the gateway
follows. The team asks for its own gateway with one small request, and
publishes each API with one more. Every gateway has the platform's checks
built in, and no team can switch off the token check, the allowed-API rule
or the header filter.

The tenant comes from **Multi-Tenant Operator**, a Red Hat certified
operator from Stakater. It's a commercial product, with a free Basic edition
that manages up to two tenants, with no expiry. Its API gateway extension
gives each tenant a gateway on OpenShift Service Mesh 3, built from Gateway
API objects and Istio policies. An identity provider such as Red Hat build
of Keycloak issues the callers' tokens.

**In this article:**

- what an API gateway for each team costs today, and where that breaks down
- the tenant, and how two small requests become a gateway and a published
  API
- how one call passes the gateway's checks
- what teams see on the cluster
- the guardrails security owners will ask about

**Who it's for:** platform engineers and architects who run OpenShift for
many teams that publish APIs, and the people who own API security. You
should know what a gateway in a service mesh does, and the basics of OAuth
tokens. If Multi-Tenant Operator is new to you, this article introduces it
from the ground up. You don't need the earlier articles in this series.

**Want to build it?** The companion tutorial, [Hands-on: an API gateway for
each tenant on OpenShift Service
Mesh](../13-try-it-tenant-api-gateways/post.md), takes you through every
step on your own cluster, with two teams. This article explains the why and
the how, so you know what you're building.

## What an API gateway for each team costs today

A common setup puts one gateway in front of every API. Each API team keeps
its own copy of a gateway chart, and one values file for each environment.
Here's a typical one, for one API in one environment:

```yaml
# values-orders-prod.yaml: one API, one environment
gateway:
  replicas: 3
auth:
  enabled: true
  issuer: https://sso.example.com/realms/apis
  allowedApis: "orders-*"          # free text
rateLimit:
  enabled: true
  tiers: { bronze: 10, silver: 50, gold: 200 }
backendLock:
  enabled: true                    # only the gateway may call the backend
headerFilters: [ ... ]             # hand-written Envoy patches
```

A team with two APIs in three environments keeps six of these files, and
runs six gateways. Each gateway runs its replicas all the time, also when
nobody calls the API. Forty teams like that run 240 gateways.

Then comes the upkeep. A fix in the base chart is copied into every team's
repository by hand, and the copies drift apart. Each team writes its own
patches to the Envoy configuration for the header handling and the rate
limit. So every mesh upgrade must be checked against forty sets of patches,
each a little different. And three groups own one request: the mesh labels,
the identity provider's roles and the gateway values. A gateway can deploy
fine while a namespace label is missing.

The ways it breaks:

- One wrong value, `enabled: false`, turns the token check off, and nothing
  checks it.
- `allowedApis: "*"` lets any caller with a valid token call the API.
- A caller sends its own `x-sub` header, and a backend that trusts that
  header acts for someone else.
- A pod in another namespace calls the backend directly, past the gateway.

## The idea

In Multi-Tenant Operator, a **tenant** is a team and everything it owns: its
namespaces, its people, its quotas. You define it once:

```yaml
apiVersion: tenantoperator.stakater.com/v1beta3
kind: Tenant
metadata:
  name: team-a
spec:
  accessControl:
    owners:
      groups: [team-a-owners]
  namespaces:
    withTenantPrefix:
      - dev
      - test
    metadata:
      common:
        labels:
          istio.io/dataplane-mode: ambient
          istio.io/use-waypoint: mto-api-gateway-waypoint
```

The two labels put the team's namespaces in the ambient mesh, behind a
waypoint. That's what lets only the team's gateway call its backends.

The platform already knows which team owns which namespaces. The API gateway
extension uses that knowledge. Each tenant can have one gateway, and only
that tenant's APIs can use it.

Team `team-a` asks for its gateway with one request, in the namespace where
the gateway should run. It fills in a form in the Multi-Tenant Operator
Console, or applies the same request as YAML:

```yaml
apiVersion: templates.v2.stakater.com/v2alpha1
kind: TemplateInstance
metadata:
  name: api-gateway
  namespace: team-a-dev
spec:
  templateRef: { name: api-gateway, namespace: mto-api-gateways }
  parameters:
    - { name: version, value: "1.0.0" }   # the gateway version the team uses
```

Then it publishes its API `orders` with one more request. It names the host,
the path and the backend, and nothing about security:

```yaml
apiVersion: templates.v2.stakater.com/v2alpha1
kind: TemplateInstance
metadata:
  name: orders                    # the API name
  namespace: team-a-dev
spec:
  templateRef: { name: api, namespace: mto-api-gateways }
  parameters:
    - { name: host,    value: orders.team-a.apis.example.com }
    - { name: path,    value: /orders/v2 }
    - { name: service, value: orders }
    - { name: port,    value: "80" }
```

From these two requests, the team gets a gateway that serves its own host
names, a route for `orders`, and every check in front of it. A caller may
use `orders` only if its token names `api.team-a.orders`. The platform
derives that rule from the tenant and the API name, so nobody types it.

| By hand, per team | With Multi-Tenant Operator |
| --- | --- |
| Copy the gateway chart and fill in its values files | One request for the gateway, with a version and a few optional settings |
| Write the token check and the allowed-API rule | Rendered by the platform, from the tenant and the API name |
| Write the header and rate limit patches | Three platform-owned filters, the same on every tenant gateway |
| Choose a replica count for each gateway | One gateway per tenant, scaled with its load |
| Lock each backend to its gateway | On by default for every API in the tenant's mesh namespaces |
| Upgrade every copy of the chart | The platform installs each new version once. Each team moves with one line, when it is ready |
| Remove the gateways when a team leaves | Delete the tenant: its gateway and its policies go with it |

## How it works

The extension is one Helm chart, installed once per cluster by the platform
team. It adds no new operator and no custom resource. Everything it makes is
a Gateway API or Istio object that OpenShift Service Mesh already
understands.

| Part | Its job |
| --- | --- |
| Multi-Tenant Operator | Defines the tenants, and labels each tenant namespace with its tenant |
| Template Operator | Ships with Multi-Tenant Operator. Turns each team's request into the gateway, the routes and the policies for its tenant |
| The extension's chart | Publishes the two requests that teams use, and the platform's parts: a default deny for every tenant gateway, the rate limit service, and an admission policy |
| OpenShift Service Mesh 3 | Runs each tenant's gateway, scaled with its load, and enforces the Istio policies. In ambient mode, a waypoint enforces the backend lock |
| Red Hat build of Keycloak | Issues the callers' tokens. Each token names the APIs the caller may use, and its rate limit tier for each one |
| Redis | Holds the rate limit counters. The platform brings it |

Here's one call, from a caller `shop` to the API `orders` of `team-a`:

```mermaid
sequenceDiagram
    participant S as Caller (shop)
    participant K as Red Hat build of Keycloak
    participant G as team-a gateway
    participant R as Rate limit service
    participant O as orders (team-a-dev)
    S->>K: get a token
    K-->>S: token: api.team-a.orders, tier silver
    S->>G: GET /orders/v2, with the token
    G->>G: remove any x-sub and x-roles the caller sent
    G->>G: check the token and the allowed-API rule
    G->>R: count the call: team-a, orders, shop, silver
    R-->>G: under the limit
    G->>O: the call over mesh mTLS, x-sub and x-roles from the token
    O-->>G: 200
    G-->>S: 200
```

Each check has its own answer. No token: `403`. An invalid token: `401`. A
token for another API: `403`. Too many calls for the caller's tier: `429`. A
pod that calls `orders` directly, past the gateway, is refused by the mesh.
In each case the call never reaches the application.

## What people see

Everything in this story can be done in the Multi-Tenant Operator Console.
The platform team creates the tenant in a form. The team then asks for its
gateway and publishes its API on the console's Template Instances page, by
filling in each template's parameters. Nobody writes YAML, and nobody sees
the gateway's configuration.

> 📷 **Screenshot to capture** (`02-mto-console-tenants.png`): Multi-Tenant Operator Console, Tenants page.
> **Highlight:** `team-a` and `team-b`.

The console then shows each team's requests and their status, and the
tenant's graph shows what they made.

> 📷 **Screenshot to capture** (`05-mto-console-template-instances.png`): Multi-Tenant Operator Console, Template Instances page.
> **Highlight:** `api-gateway` and `orders` in `team-a-dev`, and their status.

> 📷 **Screenshot to capture** (`06-mto-console-tenant-graph.png`): Multi-Tenant Operator Console, tenant `team-a`, Graph tab. To confirm in the validation run.
> **Highlight:** the tenant, its namespace, the gateway and the route.

OpenShift Service Mesh's console shows the traffic: each tenant's calls go
through its own gateway.

> 📷 **Screenshot to capture** (`08-mesh-traffic-graph.png`): OpenShift Service Mesh console, traffic graph: calls from the `team-a` gateway to `orders`, and the `team-b` gateway on its own. To confirm in the validation run.
> **Highlight:** the `team-a` gateway, the edge to `orders`, and no edge between the two tenants.

For the details, a team reads two status objects in its own namespace. One
says whether its gateway runs and which host names it serves. The other
gives each API's URL, or the reason a request was refused.

[A short line under each screenshot, after the validation run.]

## Guardrails for security owners

The first question is always the same: can a team switch the token check
off? It can't, because there is no switch. The gateway request has a version
and five optional settings: claim headers, a correlation ID, an access log,
trace headers, and the caller headers. None of them touches the token check,
the allowed-API rule or the header filter. The platform checks each setting,
and a bad value is refused with a reason in the team's status.

What else holds:

- **The allowed-API rule can't be widened.** It comes from the tenant and
  the API name, such as `api.team-a.orders`. There is no free text, so there
  is no `*`.
- **Every gateway starts closed.** A default deny covers every tenant
  gateway before the first one exists. Each published API only adds its own
  rule.
- **One tenant, one gateway.** Routes from another tenant's namespaces can't
  attach to it, and it serves no host outside the tenant's own names.
- **Forged headers never reach the application.** The gateway removes any
  `x-sub` and `x-roles` a caller sends, in both their dash and underscore
  forms, and sets them from the token. A team whose backends don't read them
  can turn them off. The filter still removes the caller's copies.
- **Only the gateway reaches the backend.** A waypoint in the API's
  namespace refuses calls that don't come from the tenant's gateway, except
  health and metrics paths.
- **A team can't take the gateway over.** An admission policy refuses a
  tenant user who tries to edit the gateway, run a pod as the gateway, open
  a shell in a gateway pod, or add filters or policies aimed at it.

A team can turn off two checks for one of its APIs: the rate limit and the
backend lock. The platform can stop that for any tenant. If the rate limit
service is down or slow, the platform chooses what happens: the calls go
through, which is the default, or they are refused.

The platform keeps control of the rest. The identity provider, its clients
and its roles stay with the platform team. So do the rate limit tiers, the
host names each tenant gets, and the gateway versions teams may use.

The header filter, the rate limit and the optional correlation ID need three
`EnvoyFilter`s. The platform owns them, they contain no custom code, and no
team can add its own. The extension's tests run them on the Istio versions
behind each Service Mesh version it supports, so the platform checks one set
of filters at each upgrade, not one set per team. [Red Hat author: the
support statement for these three filters.]

The extension's acceptance suite proves each of these with real calls
through a real gateway: every refusal is paired with an allowed call, and a
refusal counts only with its status code, or with a refused connection for a
direct call to a backend. [After the validation run: name the OpenShift and
Service Mesh versions it ran on.]

## Try it

The free Basic edition of Multi-Tenant Operator manages two tenants. That's
all you need to give two teams their own gateways, and to see that neither
can reach the other's APIs. You bring an OpenShift cluster with OpenShift
Service Mesh 3 in ambient mode, an identity provider such as Red Hat build
of Keycloak, and Redis for the rate limit counters. Plan for the pods: each
tenant runs its gateway pods, each backend namespace a waypoint, and the
cluster one rate limit service. The tutorial, [Hands-on: an API gateway for
each tenant on OpenShift Service
Mesh](../13-try-it-tenant-api-gateways/post.md), takes you through every
step.

What it doesn't do: the extension doesn't run your identity provider. The
realms, clients and roles stay with the platform team. It isn't API
management either: there's no developer portal, and no API plans or keys to
sell. [Roadmap items readers will ask about, confirmed by engineering, with
no dates.]

## What's next

This series follows one tenant definition into the tools a platform team
runs. The next article takes it one step further.

## About Multi-Tenant Operator

Multi-Tenant Operator, from Stakater, turns a shared OpenShift cluster into
a platform of tenants. Each team is defined once, and that boundary reaches
its projects, its access, its quotas, its costs and, through extensions,
tools such as Vault. It's a Red Hat certified operator, available in
OperatorHub.

- **Try it free:** the Basic edition manages up to two tenants, with no
  expiry and no capability held back.
- **Learn more:** [docs.stakater.com/mto](https://docs.stakater.com/mto/)
- **Running more than two teams?** Multi-Tenant Operator Enterprise adds
  unlimited tenants and a support commitment. Contact
  [sales@stakater.com](mailto:sales@stakater.com).

---

*[Authors and their companies, as agreed for the topic.]*
