# Topic 5: one Grafana, an organization per tenant. Story and outline

This is stage 1 of [how a topic is made](../docs/content-strategy.md#how-a-topic-is-made):
the story, for the three authors to agree.

**Status:** proposal, not agreed yet. [Post 9](post.md) and
[post 10](../10-try-it-tenants-and-grafana/post.md) are drafted from it, for
the rebuilt extension. The whole tutorial ran on OpenShift 4.21 on
2026-12-21, which gave the screenshots and clips; steps 5 to 13 also ran on
2026-12-11.

## Decided

- **The tutorial is driven from the Multi-Tenant Operator console**
  (Rasheed, 2026-12-11, after the Argo CD and Grafana demo): the platform
  team creates each tenant in the console's form, and the reader watches
  Grafana follow. A team leaves the same way. The console's YAML preview is
  the bridge to GitOps, named once in an "In production" note.
- **The posts describe the rebuilt extension:** a chart of Template Operator
  templates, and Grafana Config Operator. The earlier draft's resources
  (v0.0.4) no longer exist.
- **The tutorial brings storage with data in it,** for learning only: Loki
  behind a small gateway, Mimir, Tempo, and a collector that takes the team
  from the namespace label. Each team runs a small app, so Anna and Ben see
  real logs, and the isolation is visible. Making the storage check the
  caller stays out, for a later article.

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
| `mto-extension-grafana`: the chart `charts/grafana-config-mto-bootstrap`, its README and values | What the extension renders per tenant, and its defaults |
| `grafana-config-operator` | How Grafana is written to, and what is put back |
| The validation run on OpenShift 4.21 (2026-12-21, all of post 10; steps 5 to 13 also on 2026-12-11) | Every expected output, screenshot and clip |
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

## Open questions, and what was decided

| # | Question | Who, or the decision | Why it matters |
|---|---|---|---|
| 1 | Is there a public install path for the extension, both the chart and Grafana Config Operator? Both repositories are private, with no release. Grafana Config Operator's code waits in its PR #4; the validation cluster runs build 7669b6c, deployed with kustomize | Decided 2026-12-22: hold both posts until the parts are released; the version shown is the chart's 0.1.0 | Steps 1 and 4 and Clean up are filled in, and run again, at release |
| 2 | Does Red Hat Developer want a Grafana article? Grafana isn't a Red Hat product, and Red Hat ships no Grafana: the only one in the OpenShift catalog is the community Grafana Operator | Decided 2026-12-22: the Stakater blog first, then offered to Red Hat Developer | The outlet |
| 3 | Which Template Operator does the tutorial need? The chart needs Template Operator v2 PR #91 (merged 2026-11-12); its newest release, v0.0.8, doesn't have it, and Multi-Tenant Operator 1.11.1 installs that one | Decided 2026-12-22: step 1 installs Template Operator v2 on its own, with its chart; the version is the first release with PR #91 | Step 1 doesn't wait for a Multi-Tenant Operator release |
| 4 | The Grafana Operator writes into whichever organization its administrator last opened in the browser. The tutorial's `grafana.yaml` pins it to the main organization with a header. Verified on Kind with the same versions, and on OpenShift on 2026-12-21: with the header, the operator wrote nothing into a throwaway organization the administrator had opened. Answered unless engineering sees a gap | Engineering | Without it, an administrator who opens a team's organization (step 7) can copy every shared dashboard into it |
| – | Answered: publish on the rebuilt extension (it's built); storage with real data (learning-only Loki, Mimir, Tempo and a collector); the Grafana Operator from the Software Catalog works on OpenShift (5.26.0) | – | – |

## The limits the explainer states

From the deck's "know the limits" and "today versus the slides":

- One Grafana: plugins, server settings and the sign-in provider are shared.
- Access follows the group names the identity provider sends, not the
  `accessControl` lists in the `Tenant`.
- The tenant header on a data source is not authentication. An organization
  Admin can add a data source, so the storage behind Grafana needs something
  that checks the caller. By default owners become Admin; the mapping is
  configurable.
- A deleted tenant's organization is deleted with it, after a grace period
  (five minutes by default); a tenant that comes back in time keeps it.
- The default organization stays with the Grafana Operator.

## Tutorial outline (post 10)

Stands on its own. It uses the Dex that ships with Multi-Tenant Operator for
the people, the same way the
[one-login tutorial](../04-try-it-one-login-for-tenant-members/post.md)
does, but doesn't need that tutorial or Vault.

| Step | Outcome | Screenshot or clip |
|---|---|---|
| 1 | Multi-Tenant Operator is installed, with its console and Dex, and Template Operator v2 beside it | |
| 2 | One Grafana runs, with storage for each team's data and a collector | |
| 3 | Anna and Ben exist in Dex, and Grafana is a client of Dex | |
| 4 | The Grafana extension is installed (placeholder until there is a public install path) | |
| 5 | The data sources and dashboards are written once | |
| 6 | Two tenants are created in the Multi-Tenant Operator console, and get two organizations | 01: the console's form; clip 01: create, then Grafana follows; 02: the organizations |
| 7 | A team's organization holds its data sources, with its tenant, and the standard dashboards | 03 to 06 |
| 8 | Each team runs a small app | |
| 9 | Anna signs in, and sees her team's app | 07: her profile; 08: her logs |
| 10 | Ben signs in, and sees only his | 09: his logs |
| 11 | A dashboard for one team only | |
| 12 | A hand edit to a data source is put back | |
| 13 | A team leaves, from the console, and its organization goes | 10: the console's confirmation; clip 02: delete, then Grafana follows |
