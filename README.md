# Multi-Tenant Operator blog series

Blog posts about Multi-Tenant Operator, written with Red Hat and published on
Red Hat Developer first, then on the Stakater blog. Each post has a folder
holding the draft, its screenshots and the examples readers run.

Topics come in pairs: an **explainer** (why, for the people deciding) and a
**tutorial** (how, for the engineer who tries it). The explainer links to the
tutorial.

**This repository is private until post 1 is published.** It becomes public
on the day Red Hat publishes, so the examples are there when readers arrive.
Red Hat publishes first, and the Stakater blog follows, linking back to the
Red Hat post.

## Why we write these

Platform teams on OpenShift keep asking the same question: how do many teams
share a cluster, and the tools around it, without stepping on each other?
These posts answer it with Multi-Tenant Operator and the Red Hat and
HashiCorp products those teams already run.

Every post should be something a reader can try. The tutorials fit
Multi-Tenant Operator's free Basic edition, which manages two tenants, so
anyone can follow them on their own cluster. If an example doesn't run on a
clean cluster, the post isn't ready.

## Authors

- Ayesha Arshad (Stakater)
- Rasheed Amir (Stakater)
- Raffaele Spazzoli (Red Hat)

## Series

| # | Post | Outlet | Status |
|---|---|---|---|
| 1 | [One tenant, from OpenShift to Vault Enterprise](01-tenants-and-vault-enterprise/post.md) (explainer: why) | Red Hat Developer, then Stakater blog | Draft |
| 2 | [Hands-on: tenants on OpenShift, carried into Vault Enterprise](02-try-it-tenants-and-vault-enterprise/post.md) (tutorial: how) | Red Hat Developer, then Stakater blog | Draft, validated on OpenShift 4.22, screenshots captured |
| 3 | [One login, every tool: tenant members on OpenShift and Vault](03-one-login-for-tenant-members/post.md) (explainer: why) | Red Hat Developer, then Stakater blog | Draft |
| 4 | [Hands-on: one login for tenant members, on OpenShift and Vault](04-try-it-one-login-for-tenant-members/post.md) (tutorial: how) | Red Hat Developer, then Stakater blog | Draft, validated on OpenShift 4.21, screenshots captured |
| 5 | [One tenant, from OpenShift to Argo CD](05-tenants-and-argocd/post.md) (explainer: why) | Red Hat Developer, then Stakater blog | Draft |
| 6 | [Hands-on: tenants on OpenShift, carried into Argo CD](06-try-it-tenants-and-argocd/post.md) (tutorial: how) | Red Hat Developer, then Stakater blog | Draft, validated on OpenShift 4.21, screenshots captured |
| 7 | [One tenant, on every cluster](07-tenants-across-clusters/post.md) (explainer: why) | Red Hat Developer, then Stakater blog | Draft, rewritten from the [story](07-tenants-across-clusters/story.md); open questions marked in the text |
| 8 | [Hands-on: one tenant, on every cluster](08-try-it-tenants-across-clusters/post.md) (tutorial: how) | Red Hat Developer, then Stakater blog | Draft, rewritten from the [story](07-tenants-across-clusters/story.md); open questions marked in the text. Examples pass `make test`; no cluster run yet |
| 9 | [One Grafana, an organization for every tenant](09-tenants-and-grafana/post.md) (explainer: why) | Red Hat Developer to confirm, then Stakater blog | Draft, from the [story](09-tenants-and-grafana/story.md); open questions marked in the text |
| 10 | [Hands-on: one Grafana, an organization for every tenant](10-try-it-tenants-and-grafana/post.md) (tutorial: how) | Red Hat Developer to confirm, then Stakater blog | Draft; no cluster run yet. Blocked on a public install path for the Grafana extension |
| 11 | [One Quay, an organization for every tenant](11-tenants-and-quay/post.md) (explainer: why) | Red Hat Developer, then Stakater blog | Gated draft: the Quay extension is designed, not built. No tutorial until it is; see the [story](11-tenants-and-quay/story.md) |
| 12 | [One tenant, one API gateway, with the checks built in](12-tenant-api-gateways/post.md) (explainer: why) | Red Hat Developer, then Stakater blog | Draft, from the [story](12-tenant-api-gateways/story.md); open questions marked in the text |
| 13 | [Hands-on: an API gateway for each tenant on OpenShift Service Mesh](13-try-it-tenant-api-gateways/post.md) (tutorial: how) | Red Hat Developer, then Stakater blog | Draft, validated on OpenShift 4.21 (a shared demo cluster; a clean-cluster run is next); screenshots 01 to 04 captured. Tenants in the Multi-Tenant Operator Console, requests with `oc`. Blocked on a release of the extension |
| – | Tenants and Vault Community: a different isolation model | Red Hat Developer, then Stakater blog | Idea |
| – | Same story, HashiCorp angle: Vault namespaces at scale on OpenShift | IBM HashiCorp | Idea, their team writes it |

Posts 3 and 4 are separate from 1 and 2 on purpose. Posts 1 and 2 are about
apps: how a workload gets its secrets and how tenants stay apart. Posts 3
and 4 are about people signing in, which needs an identity provider with
groups and a change to the OpenShift login. Putting both in one tutorial
would double it and mix two questions. Each post says so where it ends.

## Strategy and guidelines

- [Content strategy](docs/content-strategy.md): the goals, the topic unit
  (explainer, tutorial, demo video), channels, and how a topic is made
- Guidelines: [explainer](docs/guidelines/explainer.md),
  [tutorial](docs/guidelines/tutorial.md),
  [screenshots](docs/guidelines/screenshots.md), [video](docs/guidelines/video.md),
  [recording](docs/guidelines/recording.md)
- [Templates](docs/templates/): where every new piece starts
- [Backlog](docs/backlog.md): topics not started yet, and open decisions
- [CLAUDE.md](CLAUDE.md): the rules every piece follows

## Workflow

1. Draft in `NN-slug/post.md`, with diagrams in Mermaid in the same file.
2. Put screenshots in `NN-slug/screenshots/` and the files readers run in
   `NN-slug/examples/`. Capture screenshots during the validation run, so
   they match the steps exactly.
3. Review happens on a pull request, and all three authors approve.
4. Before submitting, run the examples end to end on a clean OpenShift
   cluster.
5. Submit in the format Red Hat Developer asks for.
6. After Red Hat publishes, post on the Stakater blog with a canonical link
   to the Red Hat post.
