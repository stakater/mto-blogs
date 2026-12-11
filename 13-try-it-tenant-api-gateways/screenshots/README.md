# Screenshots

To be captured in one validation run on [OpenShift version], at 1440×900 and
2×, so each one matches exactly what the tutorial's steps do. Each file fills
the slot that names it in [post.md](../post.md).

**Highlight** is what the capture marks on the screen, following the
[screenshot guideline](../../docs/guidelines/screenshots.md#highlights).

| File | Step | Shows | Highlight | Status |
|---|---|---|---|---|
| `01-mto-console-create-tenant.png` | 3 | Multi-Tenant Operator Console, the Create Tenant drawer on the Namespace step, for `team-a` | The namespace `dev` and the two mesh labels | To capture |
| `02-mto-console-tenants.png` | 3 | Multi-Tenant Operator Console, Tenants page: `team-a` and `team-b` | The rows `team-a` and `team-b` | To capture |
| `03-mto-console-request-gateway.png` | 4 | Multi-Tenant Operator Console, the Create Instance drawer on the Parameters step, for `api-gateway` in `team-a-dev` | The template `api-gateway` and its one parameter, `version` | To capture |
| `04-mto-console-publish-api.png` | 5 | Multi-Tenant Operator Console, the Create Instance drawer on the Parameters step, for `orders` | The template `api` and its four parameters | To capture |
| `05-mto-console-template-instances.png` | 6 | Multi-Tenant Operator Console, Template Instances page: `api-gateway` and `orders` in `team-a-dev` | The two rows, and their status | To capture |
| `06-mto-console-tenant-graph.png` | 6 | Multi-Tenant Operator Console, tenant `team-a`, Graph tab | The tenant, its namespace, the gateway and the route | To capture. What the Graph tab shows for the gateway's objects is to confirm. If it shows only the namespaces, this becomes the OpenShift console's Topology view of `team-a-dev` |
| `07-mto-console-two-gateways.png` | 10 | Multi-Tenant Operator Console, Template Instances page: `api-gateway` and `orders` in `team-a-dev`, `api-gateway` and `orders-copy` in `team-b-dev` | The two gateways, one per tenant, and `orders-copy` | To capture |
| `08-mesh-traffic-graph.png` | 10 | OpenShift Service Mesh console, traffic graph for `team-a-dev` and `team-b-dev` | The `team-a` gateway, the edge to `orders`, and no edge between the two tenants | To capture. Needs the Kiali operator and the Service Mesh console plugin |

01 to 07 are required: they are the screenshots of Multi-Tenant Operator's
own console, where the tutorial does its work. 02, 05, 06 and 08 are also
used in the explainer, [post 12](../../12-tenant-api-gateways/post.md). Copy
those four into `12-tenant-api-gateways/screenshots/` once captured.

Command output stays text in the post, not a screenshot.
