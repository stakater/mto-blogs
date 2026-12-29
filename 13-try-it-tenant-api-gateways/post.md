# Hands-on: an API gateway for each tenant on OpenShift Service Mesh

<!--
Outlet: Red Hat Developer (tutorial), then the Stakater blog, canonical link back.
Companion to post 12. Clean run on 2026-12-21: OpenShift 4.21, Service Mesh
3.4.6, Red Hat build of Keycloak 26.6, cert-manager Operator 1.21,
Multi-Tenant Operator 1.11.1. The tutorial's parts were removed first, and
every step ran again in order. All output and screenshots are from that run
(the cost views also hold the first run's hours: same tenant names).
The run cluster is shared with other demos, so the run differed in four
ways: the extension was limited to team-a and team-b and the existing quota
small was kept (the step 2 note); Multi-Tenant Operator was already
installed (the step 1 note); an allow-all NetworkPolicy in team-a-dev and
team-b-dev undid another demo's baseline policy, to copy a clean cluster;
and the cluster's Docker Hub login was refused, so the rate limit image came
from a mirror (Troubleshooting). The cluster's router doesn't pass two-level
host names, so the calls used the port-forward from Troubleshooting.
Template Operator was a custom build, not the one Multi-Tenant Operator
ships. The chart reference waits for the release.
-->

Your teams want to publish APIs. Your security owners want each one behind
the same checks: a valid token, the right to call that API, a rate limit,
and no way around the gateway. [One tenant, one API gateway, with the checks
built in](../12-tenant-api-gateways/post.md) explains how Multi-Tenant
Operator gives each team such a gateway. This tutorial builds it on your
own cluster.

By the end you'll have:

- two teams, `team-a` and `team-b`, created in the Multi-Tenant Operator
  Console, each with its own API gateway on Red Hat OpenShift Service Mesh
- an API, `orders`, published with two short requests and no security
  settings
- proof that the gateway stops five kinds of bad calls and overwrites
  forged headers
- a gateway that moves to a new version with one edit by the team
- each team's gateway counted in that team's cost, in Multi-Tenant
  Operator's cost view

Allow about an hour for steps 1 to 10, most of it waiting for operators.
The cost view in step 11 fills in about an hour after step 4.

## How this tutorial works

You play three people:

| Who | Does what | Steps |
|---|---|---|
| **You, the platform team** (cluster admin) | Installs the operators and the extension once, and creates the tenants | 1 to 3, and 11 |
| **Anna**, owner of `team-a` | Asks for a gateway, publishes `orders`, tests it, and moves it to a new version | 4 to 7, and 9 |
| **Ben**, owner of `team-b` | Tries to reach `team-a`'s backend, then asks for his own gateway | 8 and 10 |

Anna and Ben work only in their own namespaces. They never write or change
the gateway's configuration.

```mermaid
flowchart LR
    P[Platform team] -->|installs once| X[API gateway extension]
    P -->|creates in the console| T[Tenants team-a and team-b]
    A[Anna, team-a] -->|2 short requests| GA[team-a gateway<br/>token check, API rule,<br/>rate limit, header filter]
    B[Ben, team-b] -->|1 short request| GB[team-b gateway]
    C[Caller with a token] --> GA
    GA -->|only way in| O[orders backend<br/>locked to team-a's gateway]
    GB -.-x|no way in| O
```

## Before you start

You need an OpenShift 4.20 or later cluster with cluster-admin access (this
tutorial was validated on 4.21), and the `oc`, `helm`, `curl`, `jq` and
`openssl` tools. Use a cluster you can change: step 1 changes a network
setting for the whole cluster.

Get the example files, and fill in your cluster's apps domain:

```bash
git clone https://github.com/stakater/mto-blogs.git
cd mto-blogs/13-try-it-tenant-api-gateways/examples
APPS_DOMAIN=$(oc get ingresses.config.openshift.io cluster -o jsonpath='{.spec.domain}')
sed -i.orig "s/\[apps domain\]/$APPS_DOMAIN/g" \
  02-keycloak.yaml 02-values.yaml 05-orders-api.yaml 10-orders-copy.yaml 10-team-b-own-route.yaml
BASE_DOMAIN=apis.$APPS_DOMAIN
```

Keep this shell open: later steps use both variables. The APIs get host
names under `$BASE_DOMAIN`, two levels below the apps domain. Check that
your wildcard DNS record covers them. Both commands should give the same
address:

```bash
nslookup orders.team-a.$BASE_DOMAIN
nslookup console-openshift-console.$APPS_DOMAIN
```

What you'll install:

| Component | Version | From | Job |
|---|---|---|---|
| Multi-Tenant Operator | 1.11 | Software Catalog (OperatorHub) | The tenants, the console, and Template Operator, which turns the teams' requests into gateways |
| Red Hat OpenShift Service Mesh 3 | 3.4 | Software Catalog (OperatorHub) | Runs each tenant's gateway, in ambient mode, and enforces the policies |
| Red Hat build of Keycloak | 26.6 | Software Catalog (OperatorHub) | Issues the callers' tokens |
| cert-manager Operator for Red Hat OpenShift | 1.21 | Software Catalog (OperatorHub) | Issues the TLS certificates |
| Redis and PostgreSQL | Red Hat's images | The example files, learning only | Rate limit counters, and Keycloak's data |
| API gateway extension for Multi-Tenant Operator | [release] | Stakater's Helm repository [URL after the release] | Gives each tenant its gateway, with the checks built in |

The Multi-Tenant Operator Basic edition is free with no expiry, and manages
up to two tenants. That's exactly what this tutorial uses.

## Step 1: Install the operators

*Who: the platform team.*

Service Mesh's ambient mode needs the cluster's network in local gateway
mode. It takes about a minute to roll out:

```bash
oc patch networks.operator.openshift.io cluster --type=merge \
  -p '{"spec":{"defaultNetwork":{"ovnKubernetesConfig":{"gatewayConfig":{"routingViaHost":true}}}}}'
```

Install the four operators, and wait for Multi-Tenant Operator's
configuration:

```bash
oc apply -f 01-operators/            # the four Subscriptions
until oc -n multi-tenant-operator get integrationconfig tenant-operator-config >/dev/null 2>&1; do sleep 10; done
```

If Multi-Tenant Operator already runs on your cluster, apply only the other
three files in `01-operators/`. A second OperatorGroup in its namespace
stops its operators.

If the Service Mesh operator doesn't start, run `oc get installplan -n
openshift-operators`. When another operator there uses manual approval,
this one needs your approval too.

Switch on Template Operator and the console. The patch also makes the
console's account, `mto@stakater.com`, a privileged user. If your cluster
already lists other privileged users, add them to it:

```bash
oc -n multi-tenant-operator patch integrationconfig tenant-operator-config --type merge -p '{
  "spec": {
    "components": {"templateOperatorV2": {"mode": "Managed"}, "console": true, "showback": true},
    "accessControl": {"privileged": {"users": ["mto@stakater.com"]}}
  }}'
```

Multi-Tenant Operator refuses a namespace without a tenant, unless it's
privileged. The platform's own namespaces are privileged:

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

Start the mesh in ambient mode, and check its two gateway classes:

```bash
until oc get crd istios.sailoperator.io istiocnis.sailoperator.io ztunnels.sailoperator.io >/dev/null 2>&1; do sleep 10; done
oc apply -f 01-mesh/                 # Istio, IstioCNI and ZTunnel
oc wait --for=condition=Ready istios/default istiocnis/default ztunnels/default --timeout=5m
oc get gatewayclass istio istio-waypoint
```

```
istio.sailoperator.io/default condition met
istiocni.sailoperator.io/default condition met
ztunnel.sailoperator.io/default condition met
NAME             CONTROLLER                    ACCEPTED   AGE
istio            istio.io/gateway-controller   True       1m
istio-waypoint   istio.io/mesh-controller      True       1m
```

Get the console's address and password, and sign in as `mto@stakater.com`:

```bash
oc -n multi-tenant-operator get routes | grep console
oc -n multi-tenant-operator get secret tenant-operator-console-credentials \
  -o jsonpath='{.data.passwordPlainText}' | base64 -d; echo
```

**In production,** pin the Service Mesh version with a `Manual` install
plan, and give the platform tools a tenant of their own. This tutorial uses
privileged namespaces to stay within two tenants.

## Step 2: Install the API gateway extension

*Who: the platform team.*

First, a private certificate authority for the tutorial. `ca.crt` lets
`curl` trust it:

```bash
until oc -n cert-manager get deploy cert-manager-webhook >/dev/null 2>&1; do sleep 10; done
oc -n cert-manager rollout status deploy/cert-manager-webhook --timeout=5m
oc apply -f 02-ca-issuer.yaml        # learning only
oc wait --for=condition=Ready certificate/tutorial-ca -n cert-manager --timeout=3m
oc get secret tutorial-ca -n cert-manager -o jsonpath='{.data.ca\.crt}' | base64 -d > ca.crt
```

Then Redis, and Keycloak with two callers. The secrets get random values on
the cluster, so no secret is in the files:

```bash
oc apply -f 02-redis.yaml            # learning only
oc create secret generic keycloak-db -n keycloak \
  --from-literal=username=keycloak --from-literal=password="$(openssl rand -hex 16)"
oc create secret generic api-callers -n keycloak \
  --from-literal=shop="$(openssl rand -hex 24)" --from-literal=bare="$(openssl rand -hex 24)"
oc apply -f 02-keycloak.yaml
oc wait --for=condition=Done keycloakrealmimports/apis -n keycloak --timeout=10m
```

```
keycloakrealmimport.k8s.keycloak.org/apis condition met
```

Then the extension. Its values set what every tenant gets: host names, the
token issuer, rate limit tiers and the access log:

If other tenants already run on your cluster, keep the extension to the
two tutorial tenants: add `--set tenants.mode=list --set
'tenants.list={team-a,team-b}'` to the `helm` command. If a quota named
`small` already exists, skip `02-quota.yaml`.

```bash
helm upgrade --install mto-api-gateway [chart reference after the release] \
  -n mto-api-gateways -f 02-values.yaml --wait
oc apply -f 02-quota.yaml
oc get templates.templates.v2.stakater.com -n mto-api-gateways
```

```
NAME                               AGE
api                                1m
api-gateway                        1m
api-gateway-policy-v1-0-0          1m
api-gateway-policy-v1-1-0          1m
api-gateway-policy-v1-2-0          1m
api-gateway-policy-v1-3-0          1m
api-gateway-policy-v1-4-0          1m
mto-extension-api-gateway-parent   1m
```

**What just happened:** the chart published two templates for teams,
`api-gateway` and `api`, and one policy for each gateway version, `1.0.0` to
`1.4.0`. It also made a default deny for every tenant gateway, the rate
limit service, and an admission policy that keeps teams away from the
gateway's configuration.

**In production,** use your own certificate authority, and a Redis and
database with persistence and access control.

> On OpenShift, `template` and `templateinstance` also name OpenShift's own kinds. That's why the commands write the full name.

## Step 3: Create two tenants in the console

*Who: the platform team.*

In the Multi-Tenant Operator Console, open **Tenants** and click **Create
Tenant**:

1. **Overview:** name `team-a`, quota `small`.
2. **Access Control:** owner `anna`. Type the name and press Enter.
3. **Namespace:** type `dev` in the tenant prefix field and click **+**.
   On the **Metadata** tab, add two common labels:
   `istio.io/dataplane-mode` = `ambient` and `istio.io/use-waypoint` =
   `mto-api-gateway-waypoint`. They put the namespace in the mesh, behind
   the backend lock.
4. **YAML:** check it, and click **Create Tenant**.

Do the same for `team-b`, with the owner `ben`.

![Multi-Tenant Operator Console, Create New Tenant drawer on the YAML step for team-a: the namespace dev and the two mesh labels, highlighted](screenshots/01-mto-console-create-tenant.png)

![Multi-Tenant Operator Console, Tenants page filtered to "team": team-a and team-b, both on quota small, highlighted](screenshots/02-mto-console-tenants.png)

Check the namespaces:

```bash
oc get ns team-a-dev team-b-dev -L stakater.com/tenant,istio.io/dataplane-mode,istio.io/use-waypoint
```

```
NAME         STATUS   AGE   TENANT   DATAPLANE-MODE   USE-WAYPOINT
team-a-dev   Active   1m    team-a   ambient          mto-api-gateway-waypoint
team-b-dev   Active   1m    team-b   ambient          mto-api-gateway-waypoint
```

To act as Anna and Ben, define two shell helpers. Multi-Tenant Operator
gives a tenant's owners their rights through a group it generates, so each
helper names that group:

```bash
TEAM_A_OWNERS=$(oc get groups -o name | grep -o 'team-a-owner-group-.*')
TEAM_B_OWNERS=$(oc get groups -o name | grep -o 'team-b-owner-group-.*')
anna() { oc --as=anna --as-group="$TEAM_A_OWNERS" "$@"; }
ben()  { oc --as=ben  --as-group="$TEAM_B_OWNERS" "$@"; }
echo $TEAM_A_OWNERS $TEAM_B_OWNERS
anna auth can-i create templateinstances.templates.v2.stakater.com -n team-a-dev
ben  auth can-i create templateinstances.templates.v2.stakater.com -n team-a-dev
```

```
team-a-owner-group-<id> team-b-owner-group-<id>
yes
no
```

Anna may make requests in her team's namespace; Ben may not. If the first
line is empty, wait a minute and run the commands again.

**In production,** people sign in through your identity provider. The
[one-login tutorial](../04-try-it-one-login-for-tenant-members/post.md)
connects one.

## Step 4: Anna asks for team-a's gateway

*Who: Anna.*

This is the whole request:

```yaml
apiVersion: templates.v2.stakater.com/v2alpha1
kind: TemplateInstance
metadata:
  name: api-gateway
  namespace: team-a-dev
spec:
  templateRef: { name: api-gateway, namespace: mto-api-gateways }
  parameters:
    - { name: version, value: "1.3.0" }
```

It names only the gateway version. Anna moves to a newer one in step 9.

```bash
anna apply -f 04-gateway.yaml
oc get configmap mto-api-gateway-status.api-gateway -n team-a-dev -o jsonpath='{.data}' | jq .
```

After a minute or two:

```json
{
  "gateway": "mto-api-gateway",
  "hostnames": "*.team-a.apis.<apps domain>",
  "status": "ok",
  "tenant": "team-a",
  "version": "1.3.0",
  "versionsAllowed": "1.0.0,1.1.0,1.2.0,1.3.0,1.4.0"
}
```

**What just happened:** Template Operator made a gateway for `team-a`'s
host names only, with the token check and the platform's header and rate
limit filters. Service Mesh started its pods, with an autoscaler. Anna
wrote no security setting: the request has no field for one.

## Step 5: Anna publishes the orders API

*Who: Anna.*

The backend is a small echo service that answers with the headers it got.
The API request names the host, the path and the backend, and nothing about
security:

```yaml
apiVersion: templates.v2.stakater.com/v2alpha1
kind: TemplateInstance
metadata:
  name: orders                    # the API name
  namespace: team-a-dev
spec:
  templateRef: { name: api, namespace: mto-api-gateways }
  parameters:
    - { name: host,    value: "orders.team-a.apis.<apps domain>" }
    - { name: path,    value: /orders/v2 }
    - { name: service, value: orders }
    - { name: port,    value: "80" }
```

```bash
anna apply -f 05-orders-backend.yaml -f 05-orders-api.yaml
```

After a minute or two, the API's status shows its URL and its checks:

```bash
oc get configmap api.orders -n team-a-dev -o jsonpath='{.data}' | jq .
```

```json
{
  "backend": "orders:80",
  "backendLock": "on",
  "gateway": "team-a-dev/mto-api-gateway",
  "issuers": "keycloak",
  "rateLimit": "on",
  "rule": "api.team-a.orders",
  "status": "ok",
  "url": "https://orders.team-a.apis.<apps domain>/orders/v2"
}
```

A caller may use `orders` only if its token has the role
`api.team-a.orders`. The platform derives this rule from the tenant and the
API name, so nobody can widen it. The tenant also gets one list of all its
APIs:

```bash
oc get configmap mto-api-gateway-apis -n team-a-dev -o jsonpath='{.data.apis}{"\n"}'
```

```
team-a-dev/orders: https://orders.team-a.apis.<apps domain>/orders/v2, rule api.team-a.orders, rate limit on, backend lock on
```

## Step 6: Call the API with a token

*Who: Anna, as a caller.*

The realm has two callers: `shop` may use `orders` at tier `silver`, and
`bare` may use no API. Get a token for `shop`, and call:

```bash
SHOP_SECRET=$(oc get secret api-callers -n keycloak -o jsonpath='{.data.shop}' | base64 -d)
TOKEN=$(printf '%s' "$SHOP_SECRET" | curl -s --cacert ca.crt https://keycloak.$APPS_DOMAIN/realms/apis/protocol/openid-connect/token \
  -d grant_type=client_credentials -d client_id=shop --data-urlencode client_secret@- | jq -r .access_token)
URL=https://orders.team-a.$BASE_DOMAIN/orders/v2/headers
curl -s --cacert ca.crt -H "Authorization: Bearer $TOKEN" $URL | jq .
```

The echo shows what reached the backend (shortened):

```json
{
  "method": "GET",
  "path": "/orders/v2/headers",
  "headers": {
    "host": "orders.team-a.apis.<apps domain>",
    "x-sub": "shop",
    "x-roles": "WyJhcGkudGVhbS1hLm9yZGVycy5zaWx2ZXIiXQ==",
    ...
  }
}
```

The gateway checked the token, then told the backend who called: `x-sub` is
the caller, and `x-roles` its roles, in base64. Decode them:

```bash
curl -s --cacert ca.crt -H "Authorization: Bearer $TOKEN" $URL | jq -r '.headers["x-roles"]' | base64 -d; echo
```

```
["api.team-a.orders.silver"]
```

A token lasts 30 minutes. **In production,** callers keep their client
secrets in a secret store.

## Step 7: See what the gateway refuses

*Who: Anna.*

Get a token for `bare`, then make the calls the gateway must refuse:

```bash
BARE_SECRET=$(oc get secret api-callers -n keycloak -o jsonpath='{.data.bare}' | base64 -d)
BARE_TOKEN=$(printf '%s' "$BARE_SECRET" | curl -s --cacert ca.crt https://keycloak.$APPS_DOMAIN/realms/apis/protocol/openid-connect/token \
  -d grant_type=client_credentials -d client_id=bare --data-urlencode client_secret@- | jq -r .access_token)
curl -s --cacert ca.crt -o /dev/null -w '%{http_code}\n' $URL                                         # no token
curl -s --cacert ca.crt -o /dev/null -w '%{http_code}\n' -H 'Authorization: Bearer not-a-token' $URL  # an invalid token
curl -s --cacert ca.crt -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $BARE_TOKEN" $URL  # no right to orders
curl -s --cacert ca.crt -H "Authorization: Bearer $TOKEN" -H 'x-sub: admin' $URL | jq '.headers["x-sub"]'  # a forged header
```

```
403
401
403
"shop"
```

Then the rate limit. Tier `silver` allows 10 calls a minute:

```bash
sleep $((60 - 10#$(date +%S)))     # wait for the next minute
for i in $(seq 1 15); do curl -s --cacert ca.crt -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $TOKEN" $URL; done | sort | uniq -c
```

```
  10 200
   5 429
```

| The call | The answer | The check |
|---|---|---|
| No token | `403` | The platform's floor: no call passes without a token |
| An invalid token | `401` | The token check |
| No right to `orders` | `403` | The API rule, `api.team-a.orders` |
| Over the caller's tier | `429` | The rate limit, per caller and API |
| A forged `x-sub` | `200`, with `x-sub: shop` | The header filter overwrites it from the token |

The refused calls never reached `orders`.

## Step 8: Prove that only the gateway reaches the backend

*Who: Ben, as an intruder.*

Ben starts a pod in his namespace, waits until it's in the mesh, and calls
`team-a`'s backend directly, then its health path:

```bash
ben run intruder -n team-b-dev --image=registry.access.redhat.com/ubi9/ubi -- sleep 600
ben wait --for=condition=Ready pod/intruder -n team-b-dev --timeout=2m
ben exec intruder -n team-b-dev -- curl -s -o /dev/null -w '%{http_code}\n' http://orders.team-a-dev.svc/headers
ben exec intruder -n team-b-dev -- curl -s -o /dev/null -w '%{http_code}\n' http://orders.team-a-dev.svc/healthz
ben delete pod intruder -n team-b-dev
```

```
pod/intruder created
pod/intruder condition met
403
200
pod "intruder" deleted
```

**What just happened:** the waypoint in `team-a-dev` refused the call,
because it didn't come from `team-a`'s gateway. The same holds for a pod in
`team-a`'s own namespace. Health and metrics paths stay open for probes and
monitoring. The lock covers mesh callers that use the Service's name. A pod
outside the mesh, or a call to a pod's IP address, isn't covered; the
extension's documentation lists the platform settings for these cases.

## Step 9: Move to a new gateway version, and tune it

*Who: Anna.*

The platform installs each gateway version once, and each team moves when
it is ready. Version `1.4.0` adds the platform's default access log. Anna
moves to it, and turns on a correlation ID in the same edit:

```yaml
  parameters:
    - { name: version,       value: "1.4.0" }
    - { name: correlationId, value: "on" }   # an x-correlation-id on every call
```

A team's settings never touch the token check, the API rule or the header
filter. Apply the change, and after a minute read the result:

```bash
anna apply -f 09-gateway-v1-4.yaml
oc get configmap mto-api-gateway-apis -n team-a-dev -o jsonpath='{.data.settings}{"\n"}'
curl -s --cacert ca.crt -H "Authorization: Bearer $TOKEN" $URL | jq '.headers["x-correlation-id"]'
anna logs -n team-a-dev -l gateway.networking.k8s.io/gateway-name=mto-api-gateway --tail=100 | grep /orders/v2 | tail -1
```

```
correlationId: on, header x-correlation-id
accessLog: envoy (platform default)
"13cc1cd6-67f1-4bf3-a298-45300d06e770"
[2026-12-21T10:38:46.523Z] "GET /orders/v2/headers HTTP/2" 200 - via_upstream - "-" 0 648 14 1 ... "13cc1cd6-67f1-4bf3-a298-45300d06e770" "orders.team-a.apis.<apps domain>" ...
```

The access log line carries the same correlation ID as the call the
backend got, so the team can follow one call from the gateway to its
backend.

If the call gets `401`, the token has expired: run the `TOKEN` lines from
step 6 again.

**What just happened:** the gateway moved to the new version with no work
by the platform team, and with no restart of its pods. Each call is in the
gateway's access log. A setting the platform doesn't allow
is refused, with the reason in `refusedSettings`.

## Step 10: Give team-b its own gateway, and keep it out of team-a's

*Who: Ben.*

Ben asks for his gateway the same way, then tries two things he must not
do: publish an API on `team-a`'s host, and write his own route to
`team-a`'s gateway:

```bash
ben apply -f 10-team-b-gateway.yaml -f 10-orders-copy.yaml
```

```
templateinstance.templates.v2.stakater.com/api-gateway created
templateinstance.templates.v2.stakater.com/orders-copy created
```

The cluster takes both requests. After a minute, read their status, then
try the route:

```bash
oc get configmap mto-api-gateway-status.api-gateway -n team-b-dev -o jsonpath='{.data.status} {.data.hostnames}{"\n"}'
oc get configmap api.orders-copy -n team-b-dev -o jsonpath='{.data.status}: {.data.reason}{"\n"}'
ben apply -f 10-team-b-own-route.yaml
```

```
ok *.team-b.apis.<apps domain>
refused: host "orders.team-a.apis.<apps domain>" is not one of tenant team-b's host names (*.team-b.apis.<apps domain>)
The httproutes "orders-copy" is invalid: : ValidatingAdmissionPolicy 'mto-api-gateway-tenant-kinds' with binding 'mto-api-gateway-tenant-kinds' denied request: in a tenant namespace, only the API gateway extension makes a HTTPRoute: ben may not create one or change its spec, labels or annotations (ADR-0008)
```

**What just happened:** `team-b` got its own gateway and host names, and
the platform team did nothing for it. The extension refused the API on
`team-a`'s host, with the reason, and the admission policy refused the
route. The tenant boundary holds in the gateway too.

## Step 11: See each team's gateway in its cost

*Who: the platform team.*

Each gateway runs in its tenant's namespace, so its cost is the team's
cost. In the console, open **Cost Analysis**, **Explore**. Add the filter
**Tenant** **is** `team-a`. Under **Columns**, turn on **Controller** and
turn off **Name**. You see `team-a`'s gateway pods, the waypoint pods of the
backend lock, and `orders`, hour by hour:

![Multi-Tenant Operator Console, Cost Analysis, Explore, filtered to tenant team-a: the hourly rows of mto-api-gateway-istio, mto-api-gateway-waypoint and orders in team-a-dev, with the gateway's rows highlighted](screenshots/03-mto-console-cost-gateway-pods.png)

Then open **Cost Analysis**, **Overview**, by **Tenants**. Each team is one
line, and its gateway is counted in it:

![Multi-Tenant Operator Console, Cost Analysis, Overview by tenant, filtered to "team": one line each for team-a and team-b, highlighted](screenshots/04-mto-console-cost-per-tenant.png)

**What just happened:** beyond the cost view you switched on in step 1,
nothing was set up. A team with more APIs or more traffic sees its own
gateway scale, and its own cost grow.

## Troubleshooting

- **A request has no status:** read Template Operator's log, `oc -n
  multi-tenant-operator logs deploy/template-operator-v2-controller-manager
  --tail=20`.
- **A backend never gets ready, in a namespace with NetworkPolicies:** in
  ambient mode, health checks come from `169.254.7.127`. Allow it.
- **Calls get `503` after the nodes restarted:** restart the backend's pods,
  for example `anna rollout restart deploy/orders -n team-a-dev`.
- **The rate limit service can't pull its image:** it comes from Docker
  Hub. Set `rateLimit.service.image` in `02-values.yaml` to a mirror.
- **A call hangs, or `curl` gets another certificate:** your router doesn't
  get the two-level host names. To try the API anyway, run `oc port-forward
  -n openshift-ingress svc/router-internal-default 9443:443` in a second
  shell, and add `--connect-to ::127.0.0.1:9443` to each `curl`.

## Clean up

Remove the requests first, so the extension removes the gateways. The chart
keeps the token floor and the default deny when you uninstall it, so delete
those by hand. Multi-Tenant Operator keeps a deleted tenant's namespaces, so
delete them too. Keep this order: `02-redis.yaml` also holds the
extension's namespace. If Multi-Tenant Operator or the quota `small` was on
the cluster before this tutorial, leave `multi-tenant-operator.yaml` and
`02-quota.yaml` out.

```bash
anna delete templateinstances.templates.v2.stakater.com --all -n team-a-dev
ben  delete templateinstances.templates.v2.stakater.com --all -n team-b-dev
helm uninstall mto-api-gateway -n mto-api-gateways
oc delete authorizationpolicy mto-api-gateway-token-floor mto-api-gateway-default-deny -n istio-system
oc delete tenants.tenantoperator.stakater.com team-a team-b
oc delete namespace team-a-dev team-b-dev
oc delete -f 02-quota.yaml -f 02-keycloak.yaml -f 02-redis.yaml -f 02-ca-issuer.yaml
oc delete -f 01-mesh/ -f 01-operators/
oc delete csv -n openshift-operators -l operators.coreos.com/servicemeshoperator3.openshift-operators
oc delete namespace cert-manager
```

The network setting from step 1 stays. If the cluster used shared gateway
mode before, set `routingViaHost` back to `false`.

## What you built

Two teams, each with its own API gateway on OpenShift Service Mesh, from one
tenant definition and two short requests. `team-a` published an API without
one security setting. Its gateway checked every token, let in only allowed
callers, held each to its tier, overwrote forged headers, and was the only
way to the backend. The team moved to a new gateway version with one edit.
`team-b` couldn't use `team-a`'s host names. And each gateway was counted in
its team's cost.

Left out on purpose: methods and paths for each API, shared and internal
host names, backends outside the cluster, and tracing. The extension's team
guide covers them. [Link after the release.]

The free edition stops at two tenants. When a third team wants its gateway,
that's where Multi-Tenant Operator Enterprise comes in.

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
