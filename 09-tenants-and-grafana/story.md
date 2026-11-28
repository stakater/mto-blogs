# Topic 5: one Grafana, an organization per tenant. Story and outline

This is stage 1 of [how a topic is made](../docs/content-strategy.md#how-a-topic-is-made):
the story, for the three authors to agree.

**Status:** proposal, not agreed yet. [Post 9](post.md) and
[post 10](../10-try-it-tenants-and-grafana/post.md) are drafted from it.
Nothing in the tutorial has run on OpenShift.

## The story

A platform team runs one Grafana for forty application teams. Every team
wants its own dashboards and its own view of its data, and no team may see
another's. Grafana has the right wall for that, the organization, but
nothing connects an organization to the platform's idea of a team. So
someone creates each organization by hand, copies every data source and
every dashboard into it, repoints every panel, and maintains a sign-in
mapping per team. With the Grafana extension for Multi-Tenant Operator,
every tenant gets its own organization. People land in it by their
identity-provider group at every sign-in. A data source or dashboard is
written once and arrives in every tenant's organization, already pointing at
that tenant's data. At the end the reader has two teams on one Grafana, each
seeing only its own organization, from one data source and one dashboard
definition.

## Sources

Every claim traces to one of these. Nothing comes from memory.

| Source | What it gives |
|---|---|
| `mto-extension-grafana` (v0.0.4): README, `docs/user-guide.md`, `test/e2e` | What runs today, and what the end-to-end tests prove |
| Multi-Tenant Operator docs, "Grafana stack" section | The published behavior, the by-hand count, the YAML |
| `mto-sales` deck `/grafana-oss` and its speaker notes | The story, the limits to say plainly, what is designed and not built |

## Scope

**In:** the organization per tenant, sign-in by group, one data source and
one dashboard for every tenant, hand edits undone, a tenant removed.

**Out, and said so in the post:**

- Each tenant's logs, metrics and traces behind gateways (Loki, Mimir,
  Tempo). That's the other half of the story and a later article; see the
  [backlog](../docs/backlog.md#tenant-telemetry-behind-one-grafana-loki-mimir-and-tempo).
- The view across a person's tenants (aggregated views). Optional, off by
  default; one paragraph, no steps.
- A Grafana instance per tenant. Parked in the backlog.
- Grafana Enterprise features.

## To confirm before review

| # | Question | Who | Why it matters |
|---|---|---|---|
| 1 | Is there a public install path for the extension? The product docs say to contact Stakater until the operator is published | Engineering | Without it nobody can follow the tutorial. Step 4 is a placeholder until then |
| 2 | Does Red Hat Developer want a Grafana article? Grafana isn't a Red Hat product | Raffaele | The outlet. If not, it goes to the Stakater blog only |
| 3 | The rebuild on Template Operator and a Grafana Config Operator is designed. Do we publish on today's extension, or wait? | Rasheed | A tutorial written on today's resources would need rewriting |
| 4 | Which data source backend does the tutorial use? It needs one that accepts the tenant header with nothing in front, or the tutorial stops at "the copy exists" | Engineering | Steps 7 and 8 show the copies and the header, but no data, until this is settled |
| 5 | Does the Grafana Operator from the Software Catalog on OpenShift work with the extension as it does in the Kind-based tests? | Validation run | Every step after 2 |

## The limits the explainer states

From the deck's "know the limits" and "today versus the slides":

- One Grafana: plugins, server settings and the sign-in provider are shared.
- Access follows the group names the identity provider sends, not the
  `accessControl` lists in the `Tenant`.
- The tenant header on a data source is not authentication. An organization
  Admin can add a data source, so the storage behind Grafana needs something
  that checks the caller. By default owners become Admin; the mapping is
  configurable.
- Today a deleted tenant's organization is deleted with it.
- The default organization stays with the Grafana Operator.

## Tutorial outline (post 10)

Stands on its own. It uses the Dex that ships with Multi-Tenant Operator for
the people, the same way the
[one-login tutorial](../04-try-it-one-login-for-tenant-members/post.md)
does, but doesn't need that tutorial or Vault.

| Step | Outcome | Screenshot |
|---|---|---|
| 1 | Multi-Tenant Operator is installed, with its console and Dex | |
| 2 | One Grafana runs, from the Grafana Operator | |
| 3 | Anna and Ben exist in Dex, and Grafana is a client of Dex | |
| 4 | The Grafana extension is installed (placeholder until there is a public install path) | |
| 5 | The extension is pointed at Grafana, with sign-in and the group pattern | |
| 6 | Two tenants are two organizations | 01: Grafana as administrator, the organizations |
| 7 | One data source becomes a copy per organization, with the tenant in its header | 02: `acme`'s data source and its header |
| 8 | One dashboard arrives in every organization, repointed | |
| 9 | Anna signs in and sees `acme` only | 03: the sign-in page; 04: Anna's organization; 05: her dashboards |
| 10 | A dashboard for one tenant only | |
| 11 | A hand edit to a data source is undone | |
| 12 | A tenant is removed, and its organization goes | 06: Multi-Tenant Operator console, the tenants |
