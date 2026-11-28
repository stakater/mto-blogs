# One Quay, an organization for every tenant

<!--
Outlet: Red Hat Developer (explainer), then the Stakater blog, canonical link back.
Its tutorial is not written yet: see story.md.
Authors: Ayesha Arshad (Stakater), Rasheed Amir (Stakater), Raffaele Spazzoli (Red Hat).
Target: 1,500 to 2,000 words.
Status: GATED DRAFT. The Quay extension is designed, not built. This draft
is written from its design (mto-extension-quay) and from story.md. It cannot
be reviewed or submitted until the extension is built and tested, and every
claim here has been checked against its README and end-to-end suite.
Title options:
  - One Quay, an organization for every tenant
  - One tenant, from OpenShift to Quay
  - Pull without a password: every team its own corner of Quay
-->

[Status, to remove before review: the Quay extension for Multi-Tenant
Operator is designed, not built. Everything this draft says the extension
does is its design. Nothing here has been tested.]

A platform team runs one Red Hat Quay for forty application teams. Every
team wants to push its own images and pull them into its own namespaces. And
no team may overwrite another team's images, or pull what it shouldn't.

Quay has the right unit for this: the **organization**. An organization has
its own repositories, teams, robot accounts, quota, pruning rules and logs.
But nothing creates an organization from the platform's idea of a team. So
the platform team builds each one by hand, and copies a robot account's
token into every namespace so that pods can pull.

This article shows a different approach. You define each team once, on the
cluster, as a **tenant**, and Quay follows. Every tenant gets its own
organization. Its teams follow the tenant's groups in your identity
provider. The platform sets its quota and pruning. And pods in every one of
the tenant's namespaces pull with a token that lasts an hour, with no
password stored anywhere.

The tenant comes from **Multi-Tenant Operator**, a Red Hat certified operator
from Stakater. It's a commercial product, with a free Basic edition that
manages up to two tenants, with no expiry. The Quay extension for
Multi-Tenant Operator carries each tenant into the Red Hat Quay you already
run. Quay stays in charge of every decision.

**In this article:**

- what giving one team its own corner of Quay takes today, and where that
  breaks down
- the tenant, and how one tenant becomes one organization
- how it works, and how pods pull without a stored password
- what each team sees in Quay
- the guardrails registry owners and security teams will ask about

**Who it's for:** platform engineers and architects who run Red Hat Quay for
many teams, and the people who own the registry and its security. You should
know Quay's basics: organizations, repositories, teams and robot accounts.
If Multi-Tenant Operator is new to you, this is a good place to meet it: the
article introduces it from the ground up. You don't need the earlier
articles in this series.

**Want to build it?** [The companion tutorial doesn't exist yet. It's
written when the extension is built.]

### Why this is a separate article

Earlier articles in this series carried a tenant into the tools that hold a
team's secrets, deploy its services and show what it runs. This one carries
it into the registry that holds what the team builds. It stands on its own.

## What one team costs in Quay

Here's what the `acme` team needs on a shared Quay, done by hand:

- **An organization.**
- **A team for each level of access:** owners, editors and viewers, each
  with the right people in it.
- **Default permissions,** so a repository created tomorrow is reachable by
  those teams without anyone granting it.
- **A robot account** for pulls.
- **A pull secret** holding that robot's token, copied into every one of the
  team's namespaces.
- **A quota and a pruning rule,** set by a Quay superuser.

That's one team. Forty teams is all of it forty times, and then the upkeep:

- **The team gets a new namespace.** Copy the pull secret into it.
- **Someone leaves.** Take them out of the team in Quay, if anyone
  remembers.
- **A robot token leaks.** Make a new one, and replace it in every
  namespace.

Platform teams end up in one of three places. Some share one organization
between every team, which is quick, and lets every team overwrite every
other team's images. Some make an organization for each namespace, which
suits builds on OpenShift, but spreads one team's images over many
organizations with a long-lived robot token in each namespace. And some keep
it all by hand, where last year's robot token still pulls and the person who
left is still in the team.

## The idea: one tenant, one organization

Multi-Tenant Operator adds the object that's missing: a `Tenant` is the
team. It names the team's namespaces and its people, and the operator keeps
the cluster in line with it:

```yaml
apiVersion: tenantoperator.stakater.com/v1beta3
kind: Tenant
metadata:
  name: acme
spec:
  quota: small
  accessControl:
    owners:
      groups: [acme-owners]
    editors:
      groups: [acme-editors]
    viewers:
      groups: [acme-viewers]
  namespaces:
    withTenantPrefix: [dev, prod]
```

Nothing in it mentions Quay. The Quay extension watches tenants, and turns
each one into an organization:

| On the platform | In Quay |
|---|---|
| The tenant `acme` | The organization `acme`, private, with a quota and a pruning rule |
| The tenant's owners, editors and viewers | Three teams, each synced from its group: owners administer repositories, editors push, viewers pull |
| Each of the tenant's namespaces | Trusted by the organization's pull robot, with a pull secret that holds a one-hour token |
| A namespace added to the tenant | Trusted too, with its own pull secret. Nobody touches Quay |
| The tenant deleted | Access closed. Images kept until someone purges them |

| By hand, per team | With Multi-Tenant Operator |
|---|---|
| Create an organization | The extension creates one per tenant |
| Create teams, and add people | Three teams per tenant, synced from the identity provider's groups |
| Set default permissions | Set once per tenant, so new repositories are reachable |
| Create a robot, and copy its token into each namespace | A robot per tenant, and no token to copy: each namespace gets a one-hour token, refreshed |
| Ask a superuser for a quota and pruning | Set from the platform's defaults |
| Chase people who left, and tokens that leaked | Membership follows the group; a token is useless within the hour |

## How it works

Nothing here stands in for Quay. The extension writes Quay's own
organizations, teams and robots through Quay's API, and Quay enforces them.

| Component | Role |
|---|---|
| **Multi-Tenant Operator** | Owns the `Tenant`: its namespaces and its people |
| **Quay extension for Multi-Tenant Operator** | Installed once per cluster. Describes, per tenant, the organization, teams, robot and pull secrets it should have |
| **Template Operator** | Ships with Multi-Tenant Operator. Renders that description for every tenant, and again when a tenant gains a namespace |
| **Quay Config Operator** | From Stakater, new with this extension. Applies the result through Quay's API, and keeps each pull secret fresh |
| **Red Hat Quay** | Enforces every organization, team, robot, quota and pruning rule |
| **The cluster's token issuer** | Vouches for each namespace's ServiceAccount, so Quay can check it without a shared secret |
| **Your identity provider** | Signs people in, and says which groups they're in |

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Platform admin
    actor Anna as Anna, acme team
    participant MTO as Multi-Tenant Operator
    participant Ext as Quay extension
    participant Quay as Red Hat Quay
    participant Pod as Pod in acme-dev

    Admin->>MTO: create Tenant "acme"
    Ext->>Quay: organization "acme": teams, robot, quota, pruning
    Anna->>Quay: sign in through the identity provider
    Quay-->>Anna: team "editors" in acme, from her group
    Anna->>Quay: push acme/shop
    Ext->>Quay: acme-dev's ServiceAccount token
    Quay-->>Ext: robot token, valid one hour
    Ext->>Pod: pull secret in acme-dev, refreshed before it expires
    Pod->>Quay: pull acme/shop
```

### Pods pull without a stored password

This is the part security teams remember. Quay's robot accounts can trust an
outside token issuer, and exchange a token from it for a robot token that
lasts one hour.

Each of the tenant's namespaces has a ServiceAccount for pulling. The
cluster issues it a short-lived token. That token goes to Quay, Quay checks
who issued it and which namespace it's from, and hands back a one-hour robot
token. The extension writes it into the namespace's pull secret, and renews
it before it expires. Pods pull exactly as they always have.

There's no long-lived robot token to copy, and none to leak. A token that
does leak stops working within the hour.

[To confirm with engineering: that Quay can check an OpenShift cluster's
ServiceAccount tokens, which means reaching and trusting the cluster's
issuer. Everything in this section depends on it, and it isn't proven yet.]

### People get their team's access from their group

Quay can sync a team from a group in your identity provider. The extension
creates three teams per tenant and binds each to the tenant's group. After
that, nobody edits membership in Quay: add someone to the group, and they're
in the team.

## What each team sees

[Screenshots, from the tutorial's validation run when the extension exists:
Anna's organization `acme` in Quay with its three teams; a push to
`globex` refused.]

## Guardrails for registry owners

Registry owners and security teams will ask what this setup can do. The
answers, by design:

- **Nobody in a tenant administers its organization.** Owners administer
  repositories. They can't change the teams, the robot or the quota, and
  they can't delete the organization. The platform keeps those.
- **Teams stay inside their own organization.** A team's access is to its
  own organization's repositories and nothing else.
- **The platform sets how much.** Quotas are a superuser's to set in Quay.
  The extension applies the platform's quota and pruning rule to every
  tenant, and a tenant can't raise its own.
- **No superuser token is passed around.** The Quay Config Operator signs in
  with a token Quay writes into a Secret itself. [To confirm: on which Quay
  versions.]
- **It only touches what it created.** An organization that already exists
  with a tenant's name is reported, never taken over.
- **One mistake doesn't delete releases.** Deleting a tenant closes its
  access. Its images stay until someone purges them on purpose.

Three limits are worth knowing before production.

**A group change applies at the next sign-in,** when people sign in with
OIDC. With LDAP, Quay syncs within about a minute.

**Proxy caches and mirrors stay shared.** Quay allows one upstream per
organization, so they belong in organizations the platform owns, not in each
tenant's.

**Vulnerability results are per repository.** Quay scans each repository. It
doesn't give a view per tenant.

## Try it

[To write when the extension is built: the free Basic edition, what the
reader brings (an OpenShift cluster and Red Hat Quay), the Quay versions
needed for one-hour pull tokens and for locked release tags, and the
tutorial link.]

[What isn't supported, to check against the built extension: tenants across
several clusters sharing one Quay.]

## What's next

A team's images now live in its own corner of the registry. Later in this
series, the same tenant follows the team into more of the tools it uses.

## About Multi-Tenant Operator

Multi-Tenant Operator, from Stakater, turns a shared OpenShift cluster into
a platform of tenants. Each team is defined once, and that boundary reaches
its projects, its access, its quotas, its costs and, through extensions,
tools such as Argo CD and Vault. It's a Red Hat certified operator, available
in OperatorHub.

- **Try it free:** the Basic edition manages up to two tenants, with no
  expiry and no capability held back.
- **Learn more:** [docs.stakater.com/mto](https://docs.stakater.com/mto/)
- **Running more than two teams?** Multi-Tenant Operator Enterprise adds
  unlimited tenants and a support commitment. Contact
  [sales@stakater.com](mailto:sales@stakater.com).

---

*Ayesha Arshad, Stakater. Rasheed Amir, Stakater. Raffaele Spazzoli, Red Hat.*
