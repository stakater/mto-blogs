# One Grafana, an organization for every tenant

<!--
Outlet: Red Hat Developer (explainer), then the Stakater blog, canonical link back.
[To confirm with Raffaele: whether Red Hat Developer takes a Grafana article.]
Its tutorial is post 10, "Hands-on: one Grafana, an organization for every tenant".
Authors: Ayesha Arshad (Stakater), Rasheed Amir (Stakater), Raffaele Spazzoli (Red Hat).
Target: 1,500 to 2,000 words.
Status: DRAFT. Rewritten for the extension as it is built now: a chart of
Template Operator templates, and Grafana Config Operator. Claims trace to the
chart's README and to post 10's validation run on OpenShift 4.21
(2026-12-11 to 2026-12-21), which also gave the screenshots and clips here.
Anna's two screenshots (07, 08) are still to capture. Every "[To
confirm: ...]" is an open question from story.md and comes out before
review.
Title options:
  - One Grafana, an organization for every tenant
  - One tenant, from OpenShift to Grafana
  - Every team its own Grafana organization, automatically
-->

A platform team runs one Grafana on OpenShift for forty application teams.
Every team wants its own dashboards and its own view of its data. And no
team may see another team's: not its dashboards, and not its logs or
metrics.

Grafana has the right wall for this: the **organization**. Dashboards,
folders, data sources and members all belong to one organization, and
nothing crosses it. But nothing creates an organization from the platform's
idea of a team. So the platform team makes each one by hand, copies every
data source and dashboard into it, and keeps a sign-in rule for each team's
groups.

This article shows a different approach. You define each team once, on the
cluster, as a **tenant**, and Grafana follows. Every tenant gets its own
organization. People land in it by their group, at every sign-in. And a data
source or a dashboard is written once, for the whole cluster, and arrives in
every tenant's organization already pointing at that tenant's data.

The tenant comes from **Multi-Tenant Operator**, a Red Hat certified operator
from Stakater. It's a commercial product, with a free Basic edition that
manages up to two tenants, with no expiry. The Grafana extension for
Multi-Tenant Operator carries each tenant into a Grafana you already run
with the Grafana Operator. Grafana still enforces every boundary.

Here's what that looks like. A platform engineer creates a tenant in the
Multi-Tenant Operator console, and within two minutes, Grafana has an
organization for it:

![The Multi-Tenant Operator console creates the tenant globex; then Grafana's organizations list, refreshed until globex appears](../10-try-it-tenants-and-grafana/clips/01-create-tenant.gif)

**In this article:**

- what giving one team its own corner of Grafana takes today, and where
  that breaks down
- the tenant, and how one tenant becomes one organization
- how it works: sign-in, data sources and dashboards
- what each team sees in Grafana
- the guardrails Grafana owners and security teams will ask about

**Who it's for:** platform engineers and architects who run one Grafana for
many teams, and the people who own Grafana and its security. You should know
Grafana's basics: dashboards, data sources and organizations. You don't need
to know Multi-Tenant Operator, or the earlier articles in this series.

**Want to build it?** The companion tutorial,
[Hands-on: one Grafana, an organization for every tenant](https://github.com/stakater/mto-blogs/tree/main/10-try-it-tenants-and-grafana),
takes you through every step on your own cluster. This article explains the
why and the how, so you know what you're building.

### Why this is a separate article

Earlier articles in this series carried a tenant into Vault, for secrets,
and into Argo CD, for deployments. This one carries it into the tool where a
team watches what it runs. It stands on its own.

## What one team costs in Grafana

Here's what the `acme` team needs on a shared Grafana, done by hand:

- **An organization,** created through Grafana's API or its UI.
- **A copy of every data source,** in that organization. Shared storage
  such as Loki, Mimir and Tempo tells teams apart by a tenant header, so
  each copy carries `acme` in its `X-Scope-OrgID` header.
- **A copy of every shared dashboard,** imported into that organization,
  with every panel repointed at that organization's own data sources.
- **A sign-in rule per group,** so the owners, editors and viewers of `acme`
  land in the `acme` organization with the right role. That's three entries
  in Grafana's organization mapping.

Now multiply. Ten teams, three kinds of data and eight shared dashboards
come to ten organizations, thirty data sources, eighty dashboards and thirty
sign-in entries: about a hundred and fifty objects. Then keep them right:

- **A dashboard changes.** Import it again, into every organization.
- **A team arrives.** Do all of it once more.
- **A team leaves.** Undo all of it, or its organization goes on querying
  its old data.
- **Someone edits a data source in the UI.** Nothing notices.

Platform teams usually end up in one of two places. Some put every team in
one organization and separate them with folders. Folders hide dashboards,
but in Grafana's open source edition they don't hide data sources, so every
team can query every other team's data. Others run a Grafana for each team,
and take on that many upgrades, plugin sets and sign-in setups, with no
dashboard shared between them.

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
    withTenantPrefix: [dev]
```

Nothing in it mentions Grafana. The Grafana extension watches tenants, and
for each one it creates an organization with the tenant's name. Everything
else is written once, for the cluster, not once per team:

| By hand, per team | With Multi-Tenant Operator |
|---|---|
| Create an organization | The extension creates one per tenant, named after it |
| Copy each data source, and set the tenant header | One data source definition; the extension makes a copy per organization, with the tenant in its header |
| Import each dashboard, and repoint every panel | One dashboard definition; the extension puts it in every organization, where it reads that team's data |
| Add a sign-in entry per group | One pattern per role covers every tenant, present and future |
| Do it all again for a new team | Nothing: it's already a tenant |
| Undo it all when a team leaves | The organization and its content go with the tenant, after a grace period |
| Notice a data source edited by hand | The extension puts it back, within a minute |

Ten teams, three kinds of data and eight dashboards come down to eleven
definitions: three data sources and eight dashboards. One more team adds
none.

## How it works

The extension doesn't install or upgrade Grafana. It configures a Grafana
that the Grafana Operator already runs, through Grafana's own API. It has two
parts: a set of templates that describe a tenant's corner of Grafana, and
Grafana Config Operator, from Stakater, which writes what they describe into
Grafana.

| Component | Role |
|---|---|
| **Multi-Tenant Operator** | Owns the `Tenant`: its namespaces and its people. Ships the console where tenants are created, and Template Operator |
| **Template Operator** | Renders the extension's templates for every tenant, and keeps what they render in step with the tenant |
| **Grafana Config Operator** | Writes what the templates render into Grafana: organizations, data sources, folders, dashboards and the sign-in mapping. Puts back what someone changes by hand |
| **Grafana Operator** | Runs Grafana, and holds the data sources and dashboards the platform team writes once |
| **Grafana** | Enforces the organization boundary |
| **Your identity provider** | Signs people in, and says which groups they're in |

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Platform admin
    actor Anna as Anna, acme team
    participant MTO as Multi-Tenant Operator
    participant TO as Template Operator
    participant GCO as Grafana Config Operator
    participant IdP as Identity provider
    participant Grafana

    Admin->>MTO: create tenant "acme", in the console
    TO->>TO: render the extension's template for acme
    GCO->>Grafana: organization "acme"
    GCO->>Grafana: a copy of each shared data source, tenant "acme"
    GCO->>Grafana: the shared dashboards, in their folders
    GCO->>Grafana: sign-in mapping: acme's groups to organization acme
    Anna->>IdP: sign in
    IdP-->>Grafana: Anna, groups: acme-editors
    Grafana-->>Anna: organization acme, role Editor
```

### People land in their team's organization

Grafana can place a person in an organization, with a role, from the groups
in their sign-in token. The extension writes that mapping. For each tenant
it builds the group names from a pattern you choose, such as
`acme-owners`, `acme-editors` and `acme-viewers`, and points them at the
tenant's organization as Admin, Editor and Viewer.

The mapping is applied at every sign-in. Add someone to a team's group, and
their role is waiting the next time they sign in. Someone in two teams gets
both organizations, each with its own role.

### One data source, a copy for every tenant

You write a data source once, as a `GrafanaDatasource` in Grafana's
namespace, with an empty slot for the tenant header that shared storage such
as Loki, Mimir and Tempo reads. The extension makes a copy in every tenant's
organization, with the same name and the same UID, and the tenant in that
slot. Loki behind a gateway that reads the tenant from the path gets the
tenant in its path as well. Each copy returns that tenant's data, and nothing
else.

### One dashboard, in every organization

A dashboard is a `GrafanaDashboard`, also written once. The extension puts
it in every tenant's organization, in the same folder it has upstream.
Because each data source copy keeps its UID, a panel that reads `loki` reads
the team's own Loki in every organization: nothing is repointed, and the
dashboard never names a team. One annotation narrows a dashboard or a data
source to the tenants you name.

## What each team sees

Anna, on the `acme` team, signs in to Grafana through the identity provider.
She lands in her team's organization, and it's the only one she belongs to:

> 📷 **Screenshot to capture** (`07-grafana-anna-profile.png`, from post 10's step 9): Grafana as Anna, her profile, Organizations: `acme`, role Editor.
> **Highlight:** the row `acme`, with the role Editor.

Her organization holds the shared dashboards, already reading `acme`'s data.
The logs are those of her team's apps, `checkout` and `payments`:

> 📷 **Screenshot to capture** (`08-grafana-anna-logs.png`, from post 10's step 9): Grafana as Anna, the dashboard Application logs: checkout and payments.
> **Highlight:** the apps in the legend.

Ben, on `globex`, opens the same dashboard, with the same query, and sees
only his team's apps:

![Grafana as Ben, the dashboard Application logs: log lines of shipping and tracking, with the apps in the legend highlighted](../10-try-it-tenants-and-grafana/screenshots/09-grafana-ben-logs.png)

## Guardrails for Grafana owners

Grafana owners and security teams will ask what this setup can do. The
answers:

- **The organization is Grafana's own wall.** Dashboards, folders, data
  sources and members are per organization in Grafana's open source edition.
  The extension uses organizations as Grafana designed them.
- **The extension acts as Grafana's administrator.** It calls Grafana's API
  with the admin credentials the Grafana Operator creates. Treat the
  extension and its configuration as you treat those credentials.
- **Access follows your identity provider's groups.** The extension builds
  each group name from the tenant's name and your pattern. It doesn't read
  the people listed in the `Tenant`. Whoever manages those groups decides
  who sees a team's organization.
- **A person in no team gets no team's organization.** The sign-in mapping
  sends people only to the organizations of the tenants whose groups they're
  in.
- **The extension only removes what it made.** A dashboard a team builds by
  hand in its organization is never changed or deleted while the team's
  tenant exists.
- **Hand edits go back.** Change a data source a tenant got from the
  extension, in Grafana or in the cluster, and it's put back within a
  minute.

Three limits are worth knowing before production.

**The tenant header is not authentication.** It tells shared storage which
tenant a query is for, and an organization's Admin can add a data source
with any header. By default a tenant's owners become Admin. Either put
something in front of your storage that checks who is calling, or map owners
to Editor, which can't add data sources. The mapping is yours to set.

**It's one Grafana.** Plugins, server settings and the sign-in provider are
shared by every team. A team that needs its own needs its own Grafana, which
this article doesn't cover.

**A deleted tenant takes its organization with it,** dashboards included,
after a grace period: five minutes unless you set another. A tenant created
again within the grace keeps its organization and everything in it. Export
what you want to keep before you delete a tenant.

We ran the companion tutorial's tenant steps on OpenShift 4.21: a tenant
created and deleted in the console, with its organization following, data
sources and dashboards per organization, a dashboard for one team only, a
hand edit put back, and a real sign-in through Dex.

## Try it

Multi-Tenant Operator's Basic edition is free with no expiry, and manages up
to two tenants. That's enough to see two teams on one Grafana, each in its
own organization, with one data source and one dashboard serving both.

You bring an OpenShift cluster. The companion tutorial,
[Hands-on: one Grafana, an organization for every tenant](https://github.com/stakater/mto-blogs/tree/main/10-try-it-tenants-and-grafana),
takes you from there to Anna and Ben signing in, each to their own team's
organization, with their own app's logs.
[To confirm with engineering: the public way to install the Grafana
extension. The product documentation says to contact Stakater until it's
published.]

This article is about Grafana itself. Keeping each team's logs, metrics and
traces apart in the storage behind it, with every query checked, is covered
in a later article in this series.

## What's next

A team can now see what it runs, in its own corner of Grafana. Later in this
series, the same tenant follows the team into the tools that hold what it
builds.

## About Multi-Tenant Operator

Multi-Tenant Operator, from Stakater, turns a shared OpenShift cluster into
a platform of tenants. Each team is defined once, and that boundary reaches
its projects, its access, its quotas, its costs and, through extensions,
tools such as Argo CD, Vault and Grafana. It's a Red Hat certified operator, available
in OperatorHub.

- **Try it free:** the Basic edition manages up to two tenants, with no
  expiry and no capability held back.
- **Learn more:** [docs.stakater.com/mto](https://docs.stakater.com/mto/)
- **Running more than two teams?** Multi-Tenant Operator Enterprise adds
  unlimited tenants and a support commitment. Contact
  [sales@stakater.com](mailto:sales@stakater.com).

---

*Ayesha Arshad, Stakater. Rasheed Amir, Stakater. Raffaele Spazzoli, Red Hat.*
