# Topic 7: an API gateway for each tenant. Story and outline

Stage 1 of the [content strategy](../docs/content-strategy.md#how-a-topic-is-made):
the story the three authors agree on before the drafts go to review. The
drafts are [post 12](post.md) (explainer) and
[post 13](../13-try-it-tenant-api-gateways/post.md) (tutorial).

## The story

The reader is a platform team on OpenShift that publishes many internal APIs
to callers outside the cluster. Today each API team copies a gateway chart
and edits its full values file. The token check, the allowed-API rule and
the rate limit are switches in that file, and nothing checks them. A team
with two APIs in three environments runs six gateways, and every Service
Mesh upgrade must be checked against each team's hand-written filters.

At the end of the topic, the reader defines each team once as a tenant in
Multi-Tenant Operator. The team asks for its own gateway with one request,
and publishes each API with one more. Every gateway on Red Hat OpenShift
Service Mesh 3 has the platform's checks built in: a valid token, the
allowed-API rule, caller headers set from the token, and rate limit tiers.
No team can switch them off, and each tenant runs one gateway that scales
with its load.

## Format

The topic follows topic 3 (Argo CD): an explainer, a tutorial, and a demo
video in three cuts, all from one recorded run of the tutorial. The tutorial
is driven from the Multi-Tenant Operator Console: the tenants and both
requests are made in the console, and the reader watches the result there.
The terminal is only for the one-time platform installs and for the calls to
the API.

| Step | Where | Who |
|---|---|---|
| Install the operators and the extension | Terminal | Platform team |
| Create the tenants `team-a` and `team-b` | Multi-Tenant Operator Console, Create Tenant | Platform team |
| Ask for the gateway (`api-gateway`) | Multi-Tenant Operator Console, Template Instances, Create Instance | team-a |
| Publish the API (`orders`, from the template `api`) | Multi-Tenant Operator Console, Template Instances, Create Instance | team-a |
| See the result: status, sync, the tenant's graph | Multi-Tenant Operator Console | team-a |
| Call the API, and see what is refused | Terminal | A caller |

To check on a cluster before the recorded run:

- [ ] The console's Template Instances page lists and creates the gateway's
  requests. They use Template Operator v2, and the console docs show only
  examples of the first version.
- [ ] Create Tenant needs a quota, so the tutorial makes one first.
- [ ] Who signs in to the console for the team's steps: the console admin,
  as in post 6, or a member of `team-a`.

## Titles

| Piece | Title options (first = proposed) |
|---|---|
| Explainer, post 12 | One tenant, one API gateway, with the checks built in · An API gateway for every team on OpenShift Service Mesh · Forty API teams, one gateway design |
| Tutorial, post 13 | Hands-on: an API gateway for each tenant on OpenShift Service Mesh · Hands-on: give two teams their own API gateway |

## Before the posts can be reviewed

What the tutorial shows must already work, and be covered by the extension's
tests.

| Item | Needed for | Today | Next step |
|---|---|---|---|
| A release of the extension | The tutorial (readers install it) | Not released. The drops are on stacked branches in the extension's repository; its main branch has the docs only | Merge the drops and publish release 0.1.0, with its chart in a public Helm repository |
| OpenShift in the extension's support matrix | Every claim in both posts | A kind lab proves the checks on Istio 1.27.9 and 1.30.8. The OpenShift rows say "to test". One pilot runs on a test cluster with Service Mesh 3.3 | One validation run on a clean cluster: OpenShift 4.20 or later, Service Mesh 3.4 in ambient mode |
| Red Hat build of Keycloak as the token issuer | The tutorial | "To test" in the support matrix | Install it in the validation run, with one realm and one client per caller. Post 4 uses Dex, so the tutorial sets Keycloak up itself |
| The Basic edition, two tenants | The tutorial | The extension reads only the tenant label on namespaces | Confirm that the extension and Template Operator in Managed mode work with the Basic edition |
| The three platform-owned filters | The explainer's guardrails | The rate limit and the header filter use three `EnvoyFilter`s that the platform owns and tests on each mesh upgrade. Red Hat does not support `EnvoyFilter` as a production feature | Agree with the Red Hat author how the post says this |
| Redis and the rate limit service | The tutorial | The platform brings Redis. The chart deploys the rate limit service | A learning-only Redis in the tutorial, with an "In production" note |

## Open questions

- [ ] Authors: the same three as topic 3?
- [ ] Timing: hold the tutorial run and the publication until release 0.1.0?
- [ ] The three platform-owned filters: how does the explainer state the
  support position, so that it is plain and fair to OpenShift Service Mesh?
- [ ] Red Hat Connectivity Link: leave it out, or add one neutral line for
  readers who need full API management (a developer portal, plans)? The
  series makes no comparisons.
- [ ] Licence: is the API gateway extension part of the Basic edition, or a
  separate extension with its own terms?
- [ ] Pilot: no customer name in the posts. May the explainer say that a
  platform team runs a pilot, with no name?
- [ ] Ambient mode: the backend lock needs ambient mode and a waypoint.
  Which Service Mesh 3 versions support them, as Red Hat states it?
- [ ] The admission policy's refusal message, shown in step 10, names an
  internal decision record. Drop that from the message in the extension.
