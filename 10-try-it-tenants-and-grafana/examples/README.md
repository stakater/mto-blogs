# Example files

The files used by the tutorial
[Hands-on: one Grafana, an organization for every tenant](../post.md). Follow
the tutorial for the steps.

| File | Used in | What |
|---|---|---|
| [template-operator-v2-values.yaml](template-operator-v2-values.yaml) | Step 1 | Template Operator v2's chart, on OpenShift: the webhook's certificate from OpenShift's service CA |
| [grafana.yaml](grafana.yaml) | Step 2 | One Grafana, run by the Grafana Operator, with a route |
| [telemetry.yaml](telemetry.yaml) | Step 2 | Loki behind a small gateway, Mimir and Tempo: storage for each team's logs, metrics and traces. For learning only |
| [collector.yaml](collector.yaml) | Step 2 | The collector (Grafana Alloy): each team's data, under the team from its namespace label. For learning only |
| [dex-people.yaml](dex-people.yaml) | Step 3 | Anna and Ben, in the Dex that ships with Multi-Tenant Operator. For learning only |
| [dex-client.yaml](dex-client.yaml) | Step 3 | Grafana, registered as a client of Dex |
| [values.yaml](values.yaml) | Step 4 | The Grafana extension's chart: which Grafana, how people sign in, and the group pattern |
| [shared.yaml](shared.yaml) | Step 5 | The data sources, folder and dashboards, written once for every team |
| [quota.yaml](quota.yaml) | Step 6 | The quota the tenants name in the console |
| [acme-app.yaml](acme-app.yaml) | Step 8 | `acme`'s app: checkout and payments |
| [globex-app.yaml](globex-app.yaml) | Step 8 | `globex`'s app: shipping and tracking |
| [dashboard-acme-only.yaml](dashboard-acme-only.yaml) | Step 11 | A dashboard for `acme` only |

`telemetry.yaml`, `shared.yaml` and `acme-app.yaml` are what ran on the
validation cluster, with a test label taken out and some names made clearer.
`collector.yaml` is the cluster's collector with a route for `globex` in
place of another team's. `globex-app.yaml` is `acme-app.yaml` with other
names.
