# Screenshots

Captured in the validation run on OpenShift 4.21, at 1440×900 and 2×, while
running the tutorial's steps. Each file fills the slot that names it in
[post.md](../post.md).

**Captured in the clean run on 2026-12-21**, after the tutorial's parts were
removed from the cluster. The cluster is shared with other demos, so other
tenants stay behind the drawer in 01, and 02 and 04 hide them with a "team"
filter. One box per group of highlighted elements. The cost views in 03 and 04 also hold
the first run's hours, because that run used the same tenant names; the
rows highlighted in 03 are from the clean run. On a new cluster, a reader
sees only the hours since step 4.

**Highlight** is what the capture marks on the screen, following the
[screenshot guideline](../../docs/guidelines/screenshots.md#highlights).

| File | Step | Shows | Highlight | Status |
|---|---|---|---|---|
| `01-mto-console-create-tenant.png` | 3 | Multi-Tenant Operator Console, the Create New Tenant drawer on the YAML step, for `team-a` | The namespace `dev`, and the two mesh labels | Captured |
| `02-mto-console-tenants.png` | 3 | Multi-Tenant Operator Console, Tenants page filtered to "team": `team-a` and `team-b` | The rows `team-a` and `team-b` | Captured |
| `03-mto-console-cost-gateway-pods.png` | 11 | Multi-Tenant Operator Console, Cost Analysis, Explore, filtered to tenant `team-a`, with the Controller column: the hourly rows of `mto-api-gateway-istio`, `mto-api-gateway-waypoint` and `orders` | The latest hour's two `mto-api-gateway-istio` rows | Captured |
| `04-mto-console-cost-per-tenant.png` | 11 | Multi-Tenant Operator Console, Cost Analysis, Overview by tenant, filtered to "team" | The rows `team-a` and `team-b` | Captured |

02 and 04 are also used in the explainer,
[post 12](../../12-tenant-api-gateways/post.md), and copied into
`12-tenant-api-gateways/screenshots/`.

Command output stays text in the post, not a screenshot.

## Dropped from the first plan

- **The two requests in the console** (old 03, 04, 05 and 07). The
  Multi-Tenant Operator Console, up to version 1.11.1, lists and creates only
  the earlier template kind, not the Template Operator v2 requests that the
  extension uses. The teams send their requests with `oc` instead, and the
  console shows the tenants and their costs.
- **The tenant's Graph tab** (old 06). It shows Multi-Tenant Operator's own
  objects (namespaces, groups, role bindings, quota), not the gateway.
- **The Service Mesh traffic graph** (old 08). It needs Kiali, the Service
  Mesh console plugin and user workload monitoring, which the tutorial
  doesn't install.
