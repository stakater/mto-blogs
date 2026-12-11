# Hands-on: an API gateway for each tenant on OpenShift Service Mesh

<!--
Outlet: Red Hat Developer (tutorial), then the Stakater blog, canonical link back.
Companion to post 12, "One tenant, one API gateway, with the checks built in", which explains why.
Not run yet: every command and output here comes from the extension's team
guide and its tests, and changes after the OpenShift validation run.
Screenshots: each "Screenshot to capture" block is a slot, filled during the
validation run. The full list, with highlights, is in screenshots/README.md.
-->

In [One tenant, one API gateway, with the checks built
in](../12-tenant-api-gateways/post.md), we showed how one tenant definition
gives a team its own API gateway, with the platform's checks built in. This
tutorial builds it, step by step, on your own cluster. The explainer is for
the people deciding; this tutorial is for the engineer who tries it.

By the end you'll have:

- two tenants, `team-a` and `team-b`, each made in the Multi-Tenant Operator
  Console, and each with its own gateway on OpenShift Service Mesh
- an API, `orders`, that `team-a` published from the console, with one
  request and no security settings
- a caller that gets a token from Red Hat build of Keycloak and calls
  `orders`
- proof that the checks hold: no token, a bad token, a token for another
  API, too many calls, a forged header and a direct call to the backend are
  all refused

Allow about [time, after the validation run].

## Before you start

You need:

- an OpenShift 4.20 or later cluster [exact version after the validation
  run], with cluster-admin access. Use a cluster you can change: step 1
  changes a network setting for the whole cluster.
- the `oc`, `helm`, `curl`, `jq` and `openssl` command-line tools
- the example files, with your cluster's apps domain filled in. Three of the
  files use it:

  ```bash
  git clone https://github.com/stakater/mto-blogs.git
  cd mto-blogs/13-try-it-tenant-api-gateways/examples
  APPS_DOMAIN=$(oc get ingresses.config.openshift.io cluster -o jsonpath='{.spec.domain}')
  sed -i.orig "s/\[apps domain\]/$APPS_DOMAIN/g" 02-keycloak.yaml 02-values.yaml 10-team-b-own-route.yaml
  BASE_DOMAIN=apis.$APPS_DOMAIN
  ```

  The tenants' API host names are under `$BASE_DOMAIN`, and Keycloak is at
  `keycloak.$APPS_DOMAIN`. Keep this shell open: later steps use both
  variables.

Here's what you'll install:

| Component | Version | From | Job |
|---|---|---|---|
| Multi-Tenant Operator | 1.11 | Software Catalog (OperatorHub) | Defines the two tenants, gives the console where you create them and the requests, and runs Template Operator in Managed mode |
| Red Hat OpenShift Service Mesh 3 | 3.4 | Software Catalog (OperatorHub) | Runs each tenant's gateway, in ambient mode, and enforces the policies |
| Red Hat build of Keycloak | 26.6 | Software Catalog (OperatorHub) | Issues the callers' tokens |
| cert-manager Operator for Red Hat OpenShift | channel `stable-v1` | Software Catalog (OperatorHub) | Issues the TLS certificates of the gateways and of Keycloak |
| Redis and PostgreSQL | Red Hat's images | The example files, learning only | Redis holds the rate limit counters; PostgreSQL holds Keycloak's data |
| API gateway extension for Multi-Tenant Operator | [release] | Stakater's Helm repository [URL after the release] | Gives each tenant its gateway, with the checks built in |

The Multi-Tenant Operator Basic edition is free with no expiry, and manages
up to two tenants. That's exactly what this tutorial uses.

## Step 1: Install the operators

The gateways need a service mesh, an identity provider and certificates.
Multi-Tenant Operator brings the tenants, Template Operator and the console.

Service Mesh's ambient mode needs the cluster's network in local gateway
mode. This is a setting for the whole cluster:

```bash
oc patch networks.operator.openshift.io cluster --type=merge \
  -p '{"spec":{"defaultNetwork":{"ovnKubernetesConfig":{"gatewayConfig":{"routingViaHost":true}}}}}'
```

Install the four operators. The second line waits until Multi-Tenant
Operator has made its configuration:

```bash
oc apply -f 01-operators/            # the four Subscriptions
until oc -n multi-tenant-operator get integrationconfig tenant-operator-config >/dev/null 2>&1; do sleep 10; done
```

Switch on the Template Operator that Multi-Tenant Operator ships with, and
its console:

```bash
oc -n multi-tenant-operator patch integrationconfig tenant-operator-config --type merge -p '{
  "spec": {
    "components": {"templateOperatorV2": {"mode": "Managed"}, "console": true, "showback": true},
    "accessControl": {"privileged": {"users": ["mto@stakater.com"]}}
  }}'
```

Multi-Tenant Operator refuses a namespace without a tenant label, unless it
lists the namespace as privileged. The mesh, cert-manager, Keycloak and the
extension are for the platform, not for a team. Add their namespaces to the
privileged list:

```bash
oc -n multi-tenant-operator patch integrationconfig tenant-operator-config --type json -p '[
  {"op":"add","path":"/spec/accessControl/privileged/namespaces/-","value":"^istio-system$"},
  {"op":"add","path":"/spec/accessControl/privileged/namespaces/-","value":"^istio-cni$"},
  {"op":"add","path":"/spec/accessControl/privileged/namespaces/-","value":"^ztunnel$"},
  {"op":"add","path":"/spec/accessControl/privileged/namespaces/-","value":"^cert-manager$"},
  {"op":"add","path":"/spec/accessControl/privileged/namespaces/-","value":"^cert-manager-operator$"},
  {"op":"add","path":"/spec/accessControl/privileged/namespaces/-","value":"^keycloak$"},
  {"op":"add","path":"/spec/accessControl/privileged/namespaces/-","value":"^mto-api-gateways$"}
]'
```

The patch appends to the defaults (`default`, `openshift*`, `kube*`) and
keeps them.

Now start the mesh in ambient mode, and check that it offers both gateway
classes. The gateways use `istio`, and the backend lock uses
`istio-waypoint`:

```bash
until oc get crd istios.sailoperator.io istiocnis.sailoperator.io ztunnels.sailoperator.io >/dev/null 2>&1; do sleep 10; done
oc apply -f 01-mesh/                 # Istio, IstioCNI and ZTunnel
oc wait --for=condition=Ready istios/default istiocnis/default ztunnels/default --timeout=5m
oc get gatewayclass istio istio-waypoint
```

```
[expected output, after the validation run]
```

Open the console's route, and sign in as `mto@stakater.com` with the
password Multi-Tenant Operator generated. From step 3 on, you work in this
console:

```bash
oc -n multi-tenant-operator get routes | grep console
oc -n multi-tenant-operator get secret tenant-operator-console-credentials \
  -o jsonpath='{.data.passwordPlainText}' | base64 -d; echo
```

**In production,** pin the Service Mesh version with a `Manual` install plan
approval, and move to a new minor version only after the extension supports
it. Give the platform tools a tenant of their own, such as `platform`, so
Multi-Tenant Operator manages their access like any team's. This tutorial
uses privileged namespaces to stay within the free edition's two tenants.

## Step 2: Install the API gateway extension

The platform team installs the extension once. First, a private certificate
authority for this tutorial, which signs the certificates of the gateways
and of Keycloak. Save its certificate in `ca.crt`, so that `curl` trusts
them:

```bash
until oc -n cert-manager get deploy cert-manager-webhook >/dev/null 2>&1; do sleep 10; done
oc -n cert-manager rollout status deploy/cert-manager-webhook --timeout=5m
oc apply -f 02-ca-issuer.yaml        # learning only
oc wait --for=condition=Ready certificate/tutorial-ca -n cert-manager --timeout=3m
oc get secret tutorial-ca -n cert-manager -o jsonpath='{.data.ca\.crt}' | base64 -d > ca.crt
```

Then Redis, and Keycloak with a realm of two callers. The two `oc create
secret` commands make Keycloak's database password and the callers' client
secrets on the cluster, with random values. The realm import reads them, so
no secret is in the files:

```bash
oc apply -f 02-redis.yaml            # learning only
oc create secret generic keycloak-db -n keycloak \
  --from-literal=username=keycloak --from-literal=password="$(openssl rand -hex 16)"
oc create secret generic api-callers -n keycloak \
  --from-literal=shop="$(openssl rand -hex 24)" --from-literal=bare="$(openssl rand -hex 24)"
oc apply -f 02-keycloak.yaml
oc wait --for=condition=Done keycloakrealmimports/apis -n keycloak --timeout=10m
```

Then the extension. Its values set what every tenant gets: the host names,
the token issuer, the rate limit tiers and where Redis runs. They also let
tenant members create the two requests, a right the chart then gives in
every project. The last file is the quota the two tenants use.

```bash
helm upgrade --install mto-api-gateway [chart reference after the release] \
  -n mto-api-gateways -f 02-values.yaml --wait
oc get templates.templates.v2.stakater.com -n mto-api-gateways
oc apply -f 02-quota.yaml
```

```
[expected: mto-extension-api-gateway-parent, api-gateway, api, and api-gateway-policy-v1-0-0 to api-gateway-policy-v1-4-0, one for each gateway version]
```

**What just happened:** the chart published the two templates that teams
use, `api-gateway` and `api`. It also made a default deny for every tenant
gateway, the rate limit service and the admission policy. No tenant has a
gateway yet.

**In production,** use your organization's certificate authority in place
of the tutorial's own. Use a Redis and a database that the platform runs
with persistence and access control, and keep the issuer's realm and
clients in the platform's own automation. If your platform's roles already
let tenant members create these requests, keep that right in your roles and
turn the chart's team access off.

> On OpenShift, `template` and `templateinstance` also name OpenShift's own kinds. That's why every command here writes the full name.

## Step 3: Create two tenants in the console

Each team is a tenant. You create both in the Multi-Tenant Operator Console,
with no YAML. Each tenant's namespace joins the ambient mesh and uses the
waypoint, so that only the team's gateway can call its backends.

In the console, open **Tenants** and click **Create Tenant**. Fill in the
drawer:

1. **Overview:** name `team-a`, quota `small`, from step 2.
2. **Access Control:** owner, the user `anna` (for `team-b`: `ben`).
3. **Namespace:** the namespace `dev`, with the tenant prefix, and two
   labels: `istio.io/dataplane-mode: ambient` and `istio.io/use-waypoint:
   mto-api-gateway-waypoint`.

Click **Create**. Then do the same for `team-b`.

> 📷 **Screenshot to capture** (`01-mto-console-create-tenant.png`): Multi-Tenant Operator Console, the Create Tenant drawer on the Namespace step, for `team-a`.
> **Highlight:** the namespace `dev` and the two mesh labels.

> 📷 **Screenshot to capture** (`02-mto-console-tenants.png`): Multi-Tenant Operator Console, Tenants page: `team-a` and `team-b`.
> **Highlight:** both tenants.

Check the namespaces and their labels:

```bash
oc get ns -L stakater.com/tenant,istio.io/dataplane-mode,istio.io/use-waypoint
```

```
[expected: team-a-dev and team-b-dev, each with its tenant, ambient, and mto-api-gateway-waypoint]
```

**What just happened:** Multi-Tenant Operator made the namespaces, gave the
owners their access, and put the mesh labels on them. The extension reads
the tenant label. It never labels a namespace itself.

## Step 4: team-a asks for its gateway

The team asks for its gateway with one request, in the console. It names
only the gateway version.

In the console, open **Template Instances** and click **Create
Instance(s)**. Choose **Template Instance**, then fill in the drawer:

1. **Basic Information:** instance name `api-gateway`, namespace
   `team-a-dev`, template `api-gateway`.
2. **Parameters:** `version` = `[the gateway version of the release]`. Click
   **Add**, then **Create Instance**.

> 📷 **Screenshot to capture** (`03-mto-console-request-gateway.png`): Multi-Tenant Operator Console, the Create Instance drawer on the Parameters step, for `api-gateway` in `team-a-dev`.
> **Highlight:** the template `api-gateway` and the one parameter, `version`.

Read the gateway's status:

```bash
oc get configmap mto-api-gateway-status.api-gateway -n team-a-dev -o yaml
```

```
[expected: status: ok, and the host names *.team-a.<base domain>]
```

**What just happened:** Template Operator rendered the gateway in
`team-a-dev`, and the tenant's policy with the token check and the
platform's filters. Service Mesh started the gateway pods, with an
autoscaler. The team wrote no security setting.

## Step 5: Publish the orders API

The team deploys a small echo service as its backend, then publishes it as
the API `orders`, again in the console. The request names the host, the path
and the backend, and nothing about security. The echo service is a small
script on Red Hat's Python image. It answers every path with the headers it
got, as JSON.

```bash
oc apply -f 05-orders-backend.yaml -n team-a-dev
```

In the console, click **Create Instance(s)** again:

1. **Basic Information:** instance name `orders`, namespace `team-a-dev`,
   template `api`.
2. **Parameters:** `host` = `orders.team-a.` followed by your base domain
   (`echo $BASE_DOMAIN`), `path` = `/orders/v2`, `service` = `orders`,
   `port` = `80`. Click **Add** after each one, then **Create Instance**.

> 📷 **Screenshot to capture** (`04-mto-console-publish-api.png`): Multi-Tenant Operator Console, the Create Instance drawer on the Parameters step, for `orders`.
> **Highlight:** the template `api` and its four parameters.

**What just happened:** the extension rendered the route to the tenant's
gateway, the rule that lets in only callers whose token names
`api.team-a.orders`, and the backend lock on the Service `orders`.

## Step 6: See the tenant's gateway in the console

The console shows both requests, and what they made, under the tenant.

Open **Template Instances**. Both `api-gateway` and `orders` are in
`team-a-dev`, with their status. Then open **Tenants**, click `team-a`, and
open its **Graph** tab.

> 📷 **Screenshot to capture** (`05-mto-console-template-instances.png`): Multi-Tenant Operator Console, Template Instances page.
> **Highlight:** `api-gateway` and `orders` in `team-a-dev`, and their status.

> 📷 **Screenshot to capture** (`06-mto-console-tenant-graph.png`): Multi-Tenant Operator Console, tenant `team-a`, Graph tab. To confirm in the validation run: which of the gateway's objects the graph shows.
> **Highlight:** the tenant, its namespace, and the gateway and route under it.

The API's own status gives its URL:

```bash
oc get configmap api.orders -n team-a-dev -o jsonpath='{.data.status}{"\n"}{.data.url}{"\n"}'
```

```
[expected: ok, and the URL https://orders.team-a.<base domain>/orders/v2]
```

## Step 7: Call the API with a token

The realm from step 2 has two callers. `shop` may use `orders`, at tier
`silver`. `bare` may use no API. Get a token for `shop` and call the API:

```bash
SHOP_SECRET=$(oc get secret api-callers -n keycloak -o jsonpath='{.data.shop}' | base64 -d)
TOKEN=$(printf '%s' "$SHOP_SECRET" | curl -s --cacert ca.crt https://keycloak.$APPS_DOMAIN/realms/apis/protocol/openid-connect/token \
  -d grant_type=client_credentials -d client_id=shop --data-urlencode client_secret@- | jq -r .access_token)
curl -s --cacert ca.crt -H "Authorization: Bearer $TOKEN" https://orders.team-a.$BASE_DOMAIN/orders/v2/headers | jq .
```

```
[expected: the echo's JSON: the path /orders/v2/headers, and the headers x-sub and x-roles, which the gateway set from the token]
```

A token lasts 30 minutes, so steps 8 and 9 can use the same one.

**In production,** callers keep their client secrets in a secret store,
never in a shell variable.

## Step 8: See what the gateway refuses

Each check has its own answer, so a team can tell them apart without reading
the gateway's configuration. First get a token for `bare`, the caller that
may use no API:

```bash
BARE_SECRET=$(oc get secret api-callers -n keycloak -o jsonpath='{.data.bare}' | base64 -d)
BARE_TOKEN=$(printf '%s' "$BARE_SECRET" | curl -s --cacert ca.crt https://keycloak.$APPS_DOMAIN/realms/apis/protocol/openid-connect/token \
  -d grant_type=client_credentials -d client_id=bare --data-urlencode client_secret@- | jq -r .access_token)
```

Then make the calls the gateway must refuse:

```bash
URL=https://orders.team-a.$BASE_DOMAIN/orders/v2/headers
curl -s --cacert ca.crt -o /dev/null -w '%{http_code}\n' $URL                                         # no token
curl -s --cacert ca.crt -o /dev/null -w '%{http_code}\n' -H 'Authorization: Bearer not-a-token' $URL  # an invalid token
curl -s --cacert ca.crt -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $BARE_TOKEN" $URL  # no right to orders
for i in $(seq 1 15); do curl -s --cacert ca.crt -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $TOKEN" $URL; done | sort | uniq -c
curl -s --cacert ca.crt -H "Authorization: Bearer $TOKEN" -H 'x-sub: admin' $URL | jq '.headers["x-sub"]'  # a forged header
```

```
403
401
403
[expected: up to 10 x 200, then 429 for the rest]
[expected: "shop", the x-sub from the token, not admin]
```

Tier `silver` allows 10 calls a minute. If step 7's call was in the same
minute, you see one 200 fewer.

**What just happened:** the refused calls never reached `orders`. The last
call did, with the `x-sub` from the token, because the gateway removed the
caller's copy first.

## Step 9: Prove that only the gateway reaches the backend

A token check at the gateway means little if anyone in the cluster can call
the backend directly. Try it from a pod in `team-b`'s namespace:

```bash
oc run intruder -n team-b-dev --as=ben --rm -i --restart=Never \
  --image=registry.access.redhat.com/ubi9/ubi -- curl -s -o /dev/null -w '%{http_code}\n' http://orders.team-a-dev.svc/headers
```

```
403
```

**What just happened:** the waypoint in `team-a-dev` refused the call,
because it didn't come from `team-a`'s gateway. Health and metrics paths
stay open, so probes and monitoring keep working.

## Step 10: Give team-b its own gateway

The second tenant asks for its gateway the same way, in the console: a
Template Instance `api-gateway` in `team-b-dev`, from the template
`api-gateway`, with the same version. Then it tries two things it must not
do.

First, in the console, it publishes an API `orders-copy` in `team-b-dev`,
from the template `api`, on `team-a`'s host: `host` = `orders.team-a.`
followed by your base domain, `path` = `/orders/v2`, `service` =
`orders-copy`, `port` = `80`.
The console creates the request, and the extension refuses it:

```bash
oc get configmap mto-api-gateway-status.api-gateway -n team-b-dev -o jsonpath='{.data.status}{"\n"}'
oc get configmap api.orders-copy -n team-b-dev -o yaml
```

```
ok
[expected: status: refused, and the reason: the host is not one of team-b's host names]
```

Then it writes its own route to `team-a`'s gateway, past the `api` template:

```bash
oc apply -f 10-team-b-own-route.yaml --as=ben
```

```
[expected: the admission policy mto-api-gateway-tenant-kinds denies the request: in a tenant namespace, only the API gateway extension makes an HTTPRoute]
```

> 📷 **Screenshot to capture** (`07-mto-console-two-gateways.png`): Multi-Tenant Operator Console, Template Instances page after this step: `api-gateway` and `orders` in `team-a-dev`, `api-gateway` and `orders-copy` in `team-b-dev`.
> **Highlight:** the two gateways, one per tenant, and `orders-copy`.

OpenShift Service Mesh's console shows the traffic of steps 7 to 10: every
call to `orders` went through `team-a`'s gateway, and `team-b`'s gateway
never reached it. [Validation run: this view needs the Kiali operator and
the Service Mesh console plugin. Add them to step 1, or drop this
screenshot.]

> 📷 **Screenshot to capture** (`08-mesh-traffic-graph.png`): OpenShift Service Mesh console, traffic graph for `team-a-dev` and `team-b-dev`: calls from the `team-a` gateway to `orders`, and the `team-b` gateway on its own.
> **Highlight:** the `team-a` gateway, the edge to `orders`, and no edge between the two tenants.

**What just happened:** each tenant has its own gateway and its own host
names. A tenant can publish APIs only on its own names, and only through the
`api` template. That's the boundary the tenant definition draws, carried
into the gateway.

## Clean up

Remove the teams' requests first, so the extension removes their gateways
and policies. Then remove the platform parts, in the reverse order of the
install. The chart keeps the token floor and the default deny when you
uninstall it, so that a gateway left behind never serves without a token
check. Delete those two by hand. [Order to confirm in the validation run.]

```bash
oc delete templateinstances.templates.v2.stakater.com --all -n team-a-dev --as=anna
oc delete templateinstances.templates.v2.stakater.com --all -n team-b-dev --as=ben
helm uninstall mto-api-gateway -n mto-api-gateways
oc delete authorizationpolicy mto-api-gateway-token-floor mto-api-gateway-default-deny -n istio-system
oc delete tenants.tenantoperator.stakater.com team-a team-b   # or Delete in the console's Tenants page
oc delete -f 02-quota.yaml
oc delete -f 02-keycloak.yaml -f 02-redis.yaml
oc delete -f 02-ca-issuer.yaml
oc delete -f 01-mesh/ -f 01-operators/
oc delete csv -n openshift-operators -l operators.coreos.com/servicemeshoperator3.openshift-operators
oc delete namespace cert-manager
```

Deleting a Subscription leaves its operator running, so the second-last line
removes the Service Mesh operator. The network setting from step 1 stays. If
the cluster used shared gateway mode before, set `routingViaHost` back to
`false`.

## What you built

Two teams, each with its own API gateway on OpenShift Service Mesh, from one
tenant definition and one small request. `team-a` published an API without
writing a single security setting. Its gateway checked every token, let in
only callers allowed to use `orders`, limited them to their tier, removed
forged headers, and was the only way to reach the backend. `team-b` couldn't
use `team-a`'s host names or write its own route.

Left out on purpose: shared host names split by path, internal host names,
backends outside the cluster, and the team's optional settings, such as an
access log or extra headers from the token. The extension's team guide
covers each of them. [Link after the release.]

The free edition stops at two tenants. When a third team arrives, that's
where Multi-Tenant Operator Enterprise comes in.

## About Multi-Tenant Operator

Multi-Tenant Operator, from Stakater, turns a shared OpenShift cluster into
a platform of tenants. Each team is defined once, and that boundary reaches
its projects, its access, its quotas, its costs and, through extensions,
tools such as Vault. It's a Red Hat certified operator, available in
OperatorHub.

- **Try it free:** the Basic edition manages up to two tenants, with no
  expiry and no capability held back.
- **Learn more:** [docs.stakater.com/mto](https://docs.stakater.com/mto/)
- **Running more than two teams?** Multi-Tenant Operator Enterprise adds
  unlimited tenants and a support commitment. Contact
  [sales@stakater.com](mailto:sales@stakater.com).

---

*[Authors and their companies, as agreed for the topic.]*
