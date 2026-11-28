# Example files

The files used by the tutorial
[Hands-on: one Grafana, an organization for every tenant](../post.md). Follow
the tutorial for the steps.

| File | Used in | What |
|---|---|---|
| [grafana.yaml](grafana.yaml) | Step 2 | One Grafana, run by the Grafana Operator, with a route |
| [dex-people.yaml](dex-people.yaml) | Step 3 | Anna and Ben, in the Dex that ships with Multi-Tenant Operator. For learning only |
| [dex-client.yaml](dex-client.yaml) | Step 3 | Grafana, registered as a client of Dex |
| [grafana-extension.yaml](grafana-extension.yaml) | Step 5 | The Grafana extension's configuration: which Grafana, how people sign in, and the group pattern |
| [tenants.yaml](tenants.yaml) | Step 6 | Two tenants, `acme` and `globex`, and their `Quota` |
| [datasource.yaml](datasource.yaml) | Step 7 | One data source for every tenant |
| [dashboard.yaml](dashboard.yaml) | Step 8 | One dashboard for every tenant |
| [dashboard-acme-only.yaml](dashboard-acme-only.yaml) | Step 10 | A dashboard for `acme` only |

None of these files has run on OpenShift yet. The tutorial's validation run
checks them.
