# Topic 6: one Quay, an organization per tenant. Story and outline

This is stage 1 of [how a topic is made](../docs/content-strategy.md#how-a-topic-is-made):
the story, for the three authors to agree.

**Status: gated.** The Quay extension for Multi-Tenant Operator is designed,
not built. Its repository says so: requirements and design only, no chart
yet. The content strategy says a topic starts when its extension is ready,
so this topic is ahead of the rule on purpose, to have the story and an
explainer draft waiting. [Post 11](post.md) describes the design and can't
be reviewed or submitted until the extension is built and tested. There is
no tutorial: its steps would be commands nobody has run against software
that doesn't exist yet.

## The story

A platform team runs one Red Hat Quay for forty application teams. Quay has
a unit the size of a team, the organization, with its own teams, robot
accounts, quota and pruning, but nothing creates one from the platform's
idea of a team. So someone builds each by hand, and copies a long-lived
robot token into every namespace so pods can pull. With the Quay extension
for Multi-Tenant Operator, every tenant gets its own organization. Its
teams follow the tenant's identity-provider groups. The platform sets its
quota and pruning. And pods in every tenant namespace pull with a token that
lasts one hour, with no stored password. At the end the reader has two teams
on one Quay, each pushing to its own organization and refused in the
other's, and a pod pulling with no long-lived secret anywhere.

## Sources

| Source | What it gives |
|---|---|
| `mto-extension-quay`: README, `docs/vision.md`, `docs/design.md`, `docs/acceptance.md`, `docs/quay-baseline.md`, the ADRs | The design, the isolation contract, and what Quay itself does, with sources |
| `mto-sales` deck `/quay` and its speaker notes | The story, what is safe to state as Quay fact, and what is not yet proven |

## Why this is a strong topic for the series

Quay is a Red Hat product, so this is the clearest "Red Hat product at its
best" story after OpenShift GitOps. The pull without a stored password is
the part security teams remember.

## Before the explainer can be reviewed

| # | What | Who |
|---|---|---|
| 1 | The extension and the Quay Config Operator are built, with an end-to-end suite | Engineering |
| 2 | Quay can check the cluster's ServiceAccount tokens on OpenShift: the issuer is reachable and trusted. Pulls without a password depend on it | Engineering, on a live Quay |
| 3 | Whether removing someone from a group ends their Quay session before their next sign-in | Engineering |
| 4 | What happens to pulls when Quay is unreachable for more than an hour | Engineering |
| 5 | Every sentence in post 11 about the extension checked against its README and tests, and each "[To confirm]" resolved | Authors |
| 6 | Red Hat's Quay team has seen the design. The deck asks them to validate it with us | Rasheed, Raffaele |

## Limits the explainer states

- With OIDC, a change to someone's groups applies at their next sign-in.
- Proxy caches and mirrors stay shared, platform-owned organizations.
- Vulnerability results in Quay are per repository, not per tenant.
- Nobody in a tenant is an administrator of its organization.
- Deleting a tenant closes access and keeps the images until they're purged.

## Tutorial outline, for when the extension exists

| Step | Outcome |
|---|---|
| 1 | Multi-Tenant Operator and Red Hat Quay are installed |
| 2 | The Quay extension is installed, once for the cluster |
| 3 | Two tenants are two organizations, each with three teams and a quota |
| 4 | Anna signs in to Quay and pushes to `acme` |
| 5 | Anna is refused in `globex` |
| 6 | A pod in `acme-dev` pulls, with a pull secret that holds a one-hour token |
| 7 | A new namespace for the tenant can pull, with nothing done in Quay |
| 8 | A team hand-edited in Quay is put back |
| 9 | A tenant is deleted: access closes, images stay |
