# Screenshots

Captured during the validation run on [OpenShift version], at 1440×900 and
2×, so each one matches exactly what the tutorial's steps do. Each file
fills the slot that names it in [post.md](../post.md).

**Highlight** is what the capture marks on the screen, following the
[screenshot guideline](../../docs/guidelines/screenshots.md#highlights).

| File | Step | Shows | Highlight | Status |
|---|---|---|---|---|
| `01-grafana-organizations.png` | 6 | Grafana as the administrator, Administration → General → Organizations: `Main Org.`, `acme` and `globex` | The rows `acme` and `globex` | To capture |
| `02-grafana-acme-datasource.png` | 7 | Grafana as the administrator, in organization `acme`, Connections → Data sources → Metrics, at the custom HTTP headers | The header `X-Scope-OrgID` | To capture |
| `03-grafana-login.png` | 9 | The Grafana sign-in page | The button that signs in through Dex | To capture |
| `04-grafana-anna-organization.png` | 9 | Grafana as Anna, the organization switcher, with `acme` as its only entry | The organization `acme`, with the role Editor | To capture |
| `05-grafana-anna-dashboard.png` | 9 | Grafana as Anna, the dashboards list of organization `acme`, with the shared dashboard | The dashboard, and the organization name `acme` | To capture |
| `06-mto-console-tenants.png` | 12 | Multi-Tenant Operator console, Tenants page: `acme` only | The row `acme` | To capture |

06 is required: it is the only screenshot of Multi-Tenant Operator's own
console. 04 and 05 are also used in the explainer,
[post 9](../../09-tenants-and-grafana/post.md).

02 must not show the header's value field if Grafana displays it. The
tenant's name is not a secret, but check nothing else on the page is.
