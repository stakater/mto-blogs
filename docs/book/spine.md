# The book's spine

The outline of the book: its argument, in order. Every topic in the series
is written as one of these chapters, so the book grows as the series does.
How chapters are built from blocks is in
[../content-system.md](../content-system.md); who publishes it, and when, is
in [publishing-plan.md](publishing-plan.md).

**Status:** proposal, for the three authors to agree. Nothing here is
written as a book chapter yet.

## Working title

- **Tenants, Not Namespaces:** sharing OpenShift between many teams, and
  every tool around it
- **One Tenant, Every Tool:** multi-tenancy for OpenShift platform teams
- **Walls, a Door and a Key:** building a multi-tenant platform on OpenShift

## The thesis

> A namespace is tape on the floor. A tenant is walls, a door and a key.

Platform teams that share OpenShift between many application teams need one
definition of a team: the **tenant**. When every tool, from secrets and
sign-in to deployments, dashboards and the registry, derives its boundary
from that one definition, onboarding a team, changing it and retiring it
become one change instead of dozens, and the boundary holds everywhere
without anyone keeping it in step by hand.

## The reader

| Reader | What they get from the book |
|---|---|
| **Platform engineers and architects** running shared OpenShift for many teams | The model, the patterns, and working examples they can run |
| **Security, identity and tool owners** (Vault, Argo CD, Grafana, Quay) | What the automation can and can't do in their tool, and what they keep control of |
| **Platform leads** deciding how to scale a platform team | Why a platform of tenants scales where a cluster of namespaces doesn't |

**The promise:** by the end, the reader can define a team once and carry it
into every tool their platform runs, across every cluster, and knows exactly
where each boundary's edges are.

## The two editions

The spine serves two books. See [publishing-plan.md](publishing-plan.md) for
why.

| Edition | What it covers | When |
|---|---|---|
| **The e-book** | Parts 1 and 2, built only from tested chapters, about 60 to 100 pages | First |
| **The full book** | Every part | When the series and the extensions behind it are done |

## The outline

Status: **tested** means the topic's tutorial has been validated end to end.
**Draft** means written, not validated. **Gated** means the extension isn't
built. **Idea** means not written.

### Part 1: Why a namespace isn't a team

| # | Chapter | What it argues | Series source | Status |
|---|---|---|---|---|
| 1 | **Forty teams, one cluster** | The scene, the cost of doing tenancy by hand, and the three ways it breaks | The opening and "what it costs today" of every explainer; LinkedIn season 1 | To write, from existing blocks |
| 2 | **The tenant: one definition of a team** | The `Tenant`: namespaces, people, budget, the label every tool follows. Templates for the rest | "The idea" sections of posts 1, 3 and 5 | To write, from existing blocks |
| 3 | **Derive, don't configure** | The pattern every later chapter repeats: watch the tenant, render its slice of a tool, let the tool enforce it. Who builds what, and what the automation may touch | The "how it works" sections, put side by side | To write. New synthesis |

### Part 2: One tenant, every tool

| # | Chapter | What it argues | Series source | Status |
|---|---|---|---|---|
| 4 | **Secrets: a Vault namespace per tenant** | Apps get their secrets inside their team's boundary | Topic 1, posts 1 and 2 | Tested |
| 5 | **People: one login, every tool** | A person's groups decide what they reach, in OpenShift and in Vault | Topic 2, posts 3 and 4 | Tested |
| 6 | **Deployments: an Argo CD project per tenant** | Teams deploy on their own, and are refused outside their boundary | Topic 3, posts 5 and 6 | Tested |
| 7 | **Observability: a Grafana organization per tenant** | One Grafana, every team in its own organization, one dashboard for all | Topic 5, posts 9 and 10 (pull request #22) | Draft |
| 8 | **Images: a Quay organization per tenant** | Every team its own organization, and pulls without a stored password | Topic 6, post 11 (pull request #23) | Gated |

Candidates for this part, when their extensions are built and tested:
telemetry behind gateways (Loki, Mimir, Tempo), Vault Community, Red Hat
Developer Hub, GPU quotas with Kueue.

### Part 3: Beyond one cluster

| # | Chapter | What it argues | Series source | Status |
|---|---|---|---|---|
| 9 | **One tenant, on every cluster** | The hub decides where a team exists; Multi-Tenant Operator decides what it is there | Topic 4, posts 7 and 8 (pull request #20) | Draft |
| 10 | **A tenant's own network and ingress** | From policies on one shared network to a network per tenant, and a dedicated ingress for the few that need one | Backlog: ingress sharding; user-defined networks | Idea |

### Part 4: Running a platform of tenants

| # | Chapter | What it argues | Series source | Status |
|---|---|---|---|---|
| 11 | **Guardrails: answering the owner's first question** | What the automation can and can't do, what the tests prove, and what each owner keeps | The guardrails sections, put side by side | To write. New synthesis |
| 12 | **Share or dedicate** | When a shared tool with a slice per tenant is enough, and when a tenant needs its own instance | Backlog: a tool instance per tenant | Idea |
| 13 | **A team's whole life** | Onboarding, a new hire, a reorganization, someone leaving, a team retired | `mto-sales` customer journeys | Idea |

### Back matter

- **The labs:** every tutorial, by chapter, with a link to this repository.
  The book doesn't print commands that go out of date.
- **Reference:** the `Tenant` and its fields, the group naming pattern, and
  the label every extension follows.

## What a chapter is made of

Each chapter follows the same shape, so the parts read as one book:

1. **The scene:** a team, and what it needs from this tool.
2. **The cost by hand:** shown, then multiplied.
3. **The tenant, carried into the tool:** the pattern from chapter 3, applied.
4. **What people see:** the screenshots.
5. **The edges:** guardrails and limits, plainly.
6. **Try it:** the lab, in this repository.

That's the explainer's shape. A chapter is an explainer, made longer and
more durable: the commands move to the lab, and the reasoning stays.

## Open decisions

| Decision | Options | Who |
|---|---|---|
| The title | The three above, or another | The three authors |
| Who writes the book | **Decided 2026-12-10:** Raffaele (Red Hat) writes it as a co-author. Still open: whether Ayesha co-authors the book as well as the series | Rasheed |
| How much of the book is about Multi-Tenant Operator | Central, as in the posts (fits a sponsored e-book), or one implementation of a wider pattern (needed for a trade publisher) | Rasheed. See [publishing-plan.md](publishing-plan.md) |
