# Example files

These files have not yet been run on OpenShift.

The files used by the tutorial
[Hands-on: an API gateway for each tenant on OpenShift Service Mesh](../post.md).
Follow the tutorial for the steps.

| File | Used in | What |
|---|---|---|
| [01-operators/](01-operators/) | Step 1 | The Subscriptions, with their namespaces and OperatorGroups, for Multi-Tenant Operator, Red Hat OpenShift Service Mesh 3, Red Hat build of Keycloak and cert-manager Operator for Red Hat OpenShift |
| [01-mesh/](01-mesh/) | Step 1 | Service Mesh in ambient mode: Istio, IstioCNI and ZTunnel, each in its own namespace |
| [02-ca-issuer.yaml](02-ca-issuer.yaml) | Step 2 | Learning only: a private certificate authority in cert-manager, `tutorial-ca`, that signs the gateways' and Keycloak's certificates |
| [02-redis.yaml](02-redis.yaml) | Step 2 | Learning only: one Redis for the rate limit counters, in the extension's namespace `mto-api-gateways` |
| [02-keycloak.yaml](02-keycloak.yaml) | Step 2 | Red Hat build of Keycloak, its database (learning only), and the realm `apis` with two callers: `shop`, which may call `orders` at tier `silver`, and `bare`, which may call no API |
| [02-values.yaml](02-values.yaml) | Step 2 | The extension's values: the host names, the token issuer, the rate limit tiers, Redis, and the right for tenant members to create the requests |
| [02-quota.yaml](02-quota.yaml) | Steps 2 and 3 | The Quota `small` that both tenants use |
| [05-orders-backend.yaml](05-orders-backend.yaml) | Step 5 | team-a's backend `orders`: an echo service that answers every path with the headers it got, as JSON |
| [10-team-b-own-route.yaml](10-team-b-own-route.yaml) | Step 10 | team-b's own route to team-a's gateway, which the admission policy refuses |

## Fill in your cluster's domain

Three files name your cluster's apps domain as `[apps domain]`:
`02-keycloak.yaml`, `02-values.yaml` and `10-team-b-own-route.yaml`. The API
host names are under `apis.<apps domain>`, and Keycloak is at
`keycloak.<apps domain>`. The cluster's wildcard DNS record for the apps
domain sends both to the router. Fill them in once, before step 1:

```bash
APPS_DOMAIN=$(oc get ingresses.config.openshift.io cluster -o jsonpath='{.spec.domain}')
sed -i.orig "s/\[apps domain\]/$APPS_DOMAIN/g" 02-keycloak.yaml 02-values.yaml 10-team-b-own-route.yaml
```

`sed` keeps the original of each file as `<file>.orig`.

## Secrets

No file holds a secret. `02-keycloak.yaml` reads two Secrets that the
tutorial makes with random values in step 2: `keycloak-db`, for Keycloak's
database, and `api-callers`, with the client secrets of `shop` and `bare`.
