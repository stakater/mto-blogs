# Screenshots and clips

Captured during the validation run on OpenShift 4.21, at 1440×900 and 2×,
so each one matches exactly what the tutorial's steps do. Each file fills the
slot that names it in [post.md](../post.md). The scripts in
[capture/](../capture/) take them, so a re-capture comes out the same.

**Highlight** is what the capture marks on the screen, following the
[screenshot guideline](../../docs/guidelines/screenshots.md#highlights). In
03, 06 and 07 the outline is 3 px inside the element, not 4 px outside it,
because the page clips an outline outside it.

The validation cluster had five more tenants from other work. They show in
the Multi-Tenant Operator console and in Grafana's list of organizations; a
reader's cluster shows only `acme` and `globex`. Its Grafana had made
organizations before, so `globex` has ID 37 in both clips, not 3. It has 38
in screenshot 02, which was taken after clip 02, once `globex` was created
again.

All of them were taken on 2026-12-21, on the same cluster. Most come from one
run: the console created `globex`, Anna signed in, and the console deleted
`globex`. 09 was taken after that run, when Ben signed in.

## Screenshots

| File | Step | Shows | Highlight | Status |
|---|---|---|---|---|
| `01-mto-console-access-control.png` | 6 | Multi-Tenant Operator console, Create Tenant, the Access Control part, the tab Editors, for `globex` | The tab Editors, and the group `globex-editors` | Captured |
| `02-grafana-organizations.png` | 6 | Grafana as the administrator, Administration → General → Organizations | The rows `acme` and `globex` | Captured |
| `03-grafana-globex-datasources.png` | 7 | Grafana as the administrator, in organization `globex`, Connections → Data sources: Loki, Mimir, Tempo | The three data sources | Captured |
| `04-grafana-globex-loki.png` | 7 | The data source Loki in `globex`, at its URL | The URL, ending `/api/logs/v1/globex/` | Captured |
| `05-grafana-globex-mimir-header.png` | 7 | The data source Mimir in `globex`, at its HTTP headers | The header `X-Scope-OrgID`, value configured | Captured |
| `06-grafana-globex-standard.png` | 7 | Dashboards in `globex`, the folder Standard open: App metrics, Application logs, Traces | The folder Standard | Captured |
| `07-grafana-anna-profile.png` | 9 | Grafana as Anna, her profile, Organizations: `acme`, Editor | The row `acme` | Captured |
| `08-grafana-anna-logs.png` | 9 | Grafana as Anna, Application logs: checkout and payments | The apps in the legend | Captured |
| `09-grafana-ben-logs.png` | 10 | Grafana as Ben, Application logs: shipping and tracking | The apps in the legend | Captured |
| `10-mto-console-delete-tenant.png` | 13 | Multi-Tenant Operator console, deleting `globex`: the name typed to confirm | The name `globex`, and the button Delete Tenant | Captured |

01 and 10 are required: they are the screenshots of Multi-Tenant Operator's
own console. 07, 08 and 09 are also used in the explainer,
[post 9](../../09-tenants-and-grafana/post.md).

## Clips

Each clip is recorded by a scripted browser at 1440×900, in one take. The
wait for Grafana is sped up 10 times and labeled so. Each is kept as an MP4,
and as a GIF for the posts.

| File | Step | Shows | Highlight | Status |
|---|---|---|---|---|
| `01-create-tenant` | 6 | The console creates `globex`; Grafana's organizations, refreshed until `globex` appears | Screenshot 01's two highlights, on the way; the row `globex`, in the console and in Grafana | Captured |
| `02-tenant-leaves` | 13 | The console deletes `globex`, and its list is reloaded until the row goes; Grafana's organizations, refreshed until `globex` is gone | The row `globex`, until it goes | Captured |

Clip 01 is also used in the explainer.
