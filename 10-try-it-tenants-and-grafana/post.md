# Hands-on: one Grafana, an organization for every tenant

<!--
Outlet: Red Hat Developer (tutorial), then the Stakater blog, canonical link back.
Companion to post 9, "One Grafana, an organization for every tenant", which explains why.
Screenshots and clips: captured in the validation run by the scripts in
capture/. The full list, with highlights, is in screenshots/README.md.

STATUS: HELD until the extension's two parts, and a Template Operator v2
release with PR #91, are public. The whole tutorial, from Before you start
to Clean up, ran on OpenShift 4.21 on 2026-12-21 (hc-ocp-blogs, Multi-Tenant
Operator 1.11.1), on a cluster cleaned of an earlier Grafana install. Steps 5
to 13 also ran on 2026-12-11, with 1.10.2. That run used Multi-Tenant
Operator's own Template Operator, with its image replaced by a build of main
(67f9172). Since 2026-12-22, step 1 installs Template Operator v2 on its own,
with its chart. That install was checked by rendering the chart from main
(255d882), not on a cluster: the validation cluster's Template Operator also
serves other work. Multi-Tenant Operator was installed already, and five
tenants from other work stayed, with the Quota small, so Clean up kept that
Quota. Outputs are what we saw, with only this tutorial's two tenants kept,
and organization IDs as a fresh Grafana gives them. Each "[At release: ...]"
is filled in when the parts are released: the extension's public source, the
Template Operator release, the install commands (steps 1 and 4), and
removing Grafana Config Operator. Then steps 1, 4 and Clean up run again,
with the released parts. Outlet: the Stakater blog first, then offered to Red
Hat Developer.
-->

In [One Grafana, an organization for every tenant](../09-tenants-and-grafana/post.md),
we showed how a team, defined once as a tenant, gets its own organization on
a shared Grafana, and why. This tutorial is the how: it builds it, step by
step, and drives it the way a platform team would, from the Multi-Tenant
Operator console.

By the end you'll have:

- two tenants, `acme` and `globex`, created in the Multi-Tenant Operator
  console, each with its own Grafana organization that nobody created by
  hand
- in each organization, data sources for logs, metrics and traces that read
  only that team's data, and a folder of standard dashboards
- Anna, on the `acme` team, and Ben, on `globex`, each signing in and landing
  in their own team's organization, looking at their own app's logs
- a hand edit put back, and a team leaving from the console, with Grafana
  following both

Allow about 90 minutes. Validated on OpenShift 4.21, with the Grafana
Operator 5.26 and Grafana 13.2.

## Before you start

You need:

- An OpenShift 4 cluster, and `cluster-admin` on it.
- `oc`, `helm`, `git`, `curl`, `openssl` and `htpasswd` on your machine. `htpasswd` comes
  with macOS; on Linux it's in the `httpd-tools` or `apache2-utils` package.
- Two private browser windows, for signing in as Anna and as Ben.
- The example files:

  ```bash
  git clone https://github.com/stakater/mto-blogs.git
  cd mto-blogs/10-try-it-tenants-and-grafana/examples
  ```

Run every step in the same terminal: later steps use variables that earlier
ones set.

Here's what you'll install:

| Component | Version | From | Job |
|---|---|---|---|
| Multi-Tenant Operator | 1.11.1 | Software Catalog (OperatorHub) | Owns the tenants. Runs the console, and Dex for sign-in |
| Template Operator v2 | [At release: the first release with PR #91] | Its chart, `oci://ghcr.io/stakater/charts/template-operator-v2` | Renders the extension's templates for every tenant |
| Grafana Operator | 5.26.0 | Software Catalog (OperatorHub), community | Runs Grafana, and holds what the platform team writes once |
| Grafana | 13.2.7 | [`grafana.yaml`](examples/grafana.yaml) | The one Grafana for every team |
| Loki, Mimir, Tempo and Grafana Alloy | 3.4.2, 2.17.0, 2.7.2 and 1.12.0 | [`telemetry.yaml`](examples/telemetry.yaml), [`collector.yaml`](examples/collector.yaml) | Storage for each team's logs, metrics and traces, and the collector that fills it. For learning only |
| Grafana extension for Multi-Tenant Operator | 0.1.0 | [At release: the public source] | Turns each tenant into a Grafana organization, with its sign-in, data sources and dashboards |

The extension has two parts. A chart gives Template Operator the templates
that describe a tenant's corner of Grafana. Grafana Config Operator, from
Stakater, writes what those templates render into Grafana, through Grafana's
own API.

Multi-Tenant Operator can run Template Operator v2 too. This tutorial
installs it on its own, because the extension needs a newer version than the
one in Multi-Tenant Operator 1.11.1.

The Multi-Tenant Operator Basic edition is free with no expiry, and manages
up to two tenants. That's exactly what this tutorial uses.

If you followed an earlier tutorial in this series on this cluster, run its
clean-up first, and check that no tenant named `acme` or `globex` is left:
this one uses the same names.

```bash
oc get tenants.tenantoperator.stakater.com
```

## Step 1: Install Multi-Tenant Operator

In the OpenShift console, go to **Ecosystem → Software Catalog** (on older
versions, **Operators → OperatorHub**), search for **multi tenant**, and
install **Multi Tenant Operator** with the defaults. It installs into the
`multi-tenant-operator` namespace.

Switch on the console, and Dex, which signs people in to the console and, in
this tutorial, to Grafana. The first line waits until the operator has made
its configuration:

```bash
until oc -n multi-tenant-operator get integrationconfig tenant-operator-config >/dev/null 2>&1; do sleep 10; done
oc -n multi-tenant-operator patch integrationconfig tenant-operator-config --type merge -p '{
  "spec": {
    "components": {"console": true},
    "accessControl": {"privileged": {"users": ["mto@stakater.com"]}}
  }}'
until oc -n multi-tenant-operator get route -o name | grep -q dex; do sleep 10; done
DEX_HOST=$(oc -n multi-tenant-operator get route \
  -o jsonpath='{range .items[?(@.spec.to.name=="dex")]}{.spec.host}{end}')
echo "$DEX_HOST"
```

```
integrationconfig.tenantoperator.stakater.com/tenant-operator-config patched
tenant-operator-multi-tenant-operator.apps.<your cluster domain>
```

Multi-Tenant Operator refuses a namespace that belongs to no tenant, unless
it's privileged. Grafana and its storage run in the namespace
`observability`, Grafana Config Operator in `grafana-config-operator-system`,
and Template Operator in `template-operator-v2`. None of them belongs to a
tenant, so make all three privileged:

```bash
oc -n multi-tenant-operator patch integrationconfig tenant-operator-config --type json -p '[
  {"op":"add","path":"/spec/accessControl/privileged/namespaces/-","value":"^observability$"},
  {"op":"add","path":"/spec/accessControl/privileged/namespaces/-","value":"^grafana-config-operator-system$"},
  {"op":"add","path":"/spec/accessControl/privileged/namespaces/-","value":"^template-operator-v2$"}
]'
```

Now install Template Operator v2 with its chart and
[`template-operator-v2-values.yaml`](examples/template-operator-v2-values.yaml).
The values let OpenShift issue the certificate for its webhook, in place of
cert-manager. The last line waits until it runs:

```bash
helm upgrade --install template-operator-v2 oci://ghcr.io/stakater/charts/template-operator-v2 \
  --version <the Template Operator release> \
  --namespace template-operator-v2 --create-namespace -f template-operator-v2-values.yaml
oc -n template-operator-v2 rollout status deployment/template-operator-v2-controller-manager --timeout=300s
```

[At release: the Template Operator release, the first with PR #91, and this
block's expected output. Its chart and images are private until then.]

**What just happened:** Multi-Tenant Operator is running, with its console
and Dex, and Template Operator v2 runs beside it. `DEX_HOST` is where Dex
signs people in. Later steps use it.

**In production,** give the platform tools a tenant of their own, such as
`platform`, so Multi-Tenant Operator manages their access like any team's.
This tutorial uses privileged namespaces to stay within the free edition's
two tenants.

## Step 2: Run one Grafana, and storage for each team's data

Grafana and the storage behind it need a home that no tenant owns. Create
the namespace, then install the operator that runs Grafana: in **Ecosystem →
Software Catalog**, search for **grafana**, and install **Grafana Operator**
with the defaults.

```bash
oc create namespace observability
```

Give Grafana an address on the cluster's router, and create it:

```bash
APPS_DOMAIN=$(oc get ingresses.config/cluster -o jsonpath='{.spec.domain}')
GRAFANA_HOST=grafana-observability.$APPS_DOMAIN
sed "s|<grafana host>|$GRAFANA_HOST|" grafana.yaml | oc apply -f -
until oc -n observability get deploy/grafana-deployment >/dev/null 2>&1; do sleep 10; done
oc -n observability wait deploy/grafana-deployment --for=condition=Available --timeout=300s
```

```
grafana.grafana.integreatly.org/grafana created
deployment.apps/grafana-deployment condition met
```

The Grafana Operator made an administrator account for this Grafana. Keep
its password in a variable; it isn't printed. `g` calls Grafana's API as the
administrator, for the rest of the tutorial:

```bash
GRAFANA_ADMIN_PASSWORD=$(oc -n observability get secret grafana-admin-credentials \
  -o jsonpath='{.data.GF_SECURITY_ADMIN_PASSWORD}' | base64 -d)
g() { curl -s -u "admin:$GRAFANA_ADMIN_PASSWORD" "https://$GRAFANA_HOST$1" "${@:2}"; }
g /api/orgs; echo
```

```
[{"id":1,"name":"Main Org."}]
```

If `g` prints nothing, your machine doesn't trust the certificate of the
cluster's router: add `--cacert` with the router's CA to `curl` in `g`.

Now the storage, and the collector that fills it:

```bash
oc apply -f telemetry.yaml -f collector.yaml
oc -n observability wait deploy --all --for=condition=Available --timeout=300s
```

```
deployment.apps/grafana-deployment condition met
deployment.apps/log-collector condition met
deployment.apps/loki condition met
deployment.apps/loki-gateway condition met
deployment.apps/mimir condition met
deployment.apps/tempo condition met
```

**What just happened:** one Grafana is running, with only the organization
every Grafana starts with. `grafana.yaml` also gives the Grafana Operator the
header `X-Grafana-Org-Id: "1"`. Without it, the operator would write into
whichever organization the administrator last opened in the browser, as you
will in step 7. Loki, Mimir and Tempo keep each team's data apart
by a tenant name sent with every request, in the header `X-Scope-OrgID`.
In front of Loki, a small gateway takes the tenant from the path instead:
`/api/logs/v1/acme/` reads `acme`'s logs. The collector reads the logs of
every pod in a tenant's namespaces, and writes them under the tenant from
the namespace's `stakater.com/tenant` label. An app can't choose its own
tenant. Logs flow for any tenant; metrics and traces need a route per team
at the end of `collector.yaml`, which has routes for `acme` and `globex`.

**In production,** Grafana's administrator password stays in a secret store,
and nobody calls the API with it by hand. The storage here keeps its data on
the pod and checks nobody: run a supported, persistent install, behind a
gateway that checks who is calling. That's covered in a later article in
this series.

## Step 3: Let Grafana sign people in through Dex

In this tutorial, Dex keeps the people. Each person is a `LocalUser`, with a
Secret that holds their email, password and groups. They stand in for your
company's identity provider.

Create Anna, in `acme-editors`, and Ben, in `globex-editors`:

```bash
ANNA_PASSWORD=$(openssl rand -hex 8)
BEN_PASSWORD=$(openssl rand -hex 8)

oc -n multi-tenant-operator create secret generic dex-user-anna \
  --from-literal=username=anna --from-literal=email=anna@example.com \
  --from-literal=groups=acme-editors \
  --from-literal=password="$(htpasswd -nbBC 10 "" "$ANNA_PASSWORD" | cut -d: -f2)"
oc -n multi-tenant-operator create secret generic dex-user-ben \
  --from-literal=username=ben --from-literal=email=ben@example.com \
  --from-literal=groups=globex-editors \
  --from-literal=password="$(htpasswd -nbBC 10 "" "$BEN_PASSWORD" | cut -d: -f2)"

oc apply -f dex-people.yaml
echo "anna: $ANNA_PASSWORD   ben: $BEN_PASSWORD"
```

```
secret/dex-user-anna created
secret/dex-user-ben created
localuser.auth.stakater.com/anna created
localuser.auth.stakater.com/ben created
anna: <password>   ben: <password>
```

Note both passwords. Anna and Ben sign in in steps 9 and 10.

Now make Grafana a client of Dex. Its client secret goes into a Secret next
to Grafana, where the extension reads it in step 4:

```bash
oc -n observability create secret generic grafana-oauth \
  --from-literal=client-secret="$(openssl rand -hex 24)"
sed "s|<grafana host>|$GRAFANA_HOST|" dex-client.yaml | oc apply -f -
```

```
secret/grafana-oauth created
client.auth.stakater.com/grafana created
```

**What just happened:** Dex knows two people and their groups, and knows
Grafana as a tool that may ask it to sign people in. Grafana doesn't use it
yet: the extension sets that up in the next step.

**In production,** people and groups stay in your company's identity
provider, and Dex connects to it. Any provider that sends a `groups` claim
works with the extension.

## Step 4: Install the Grafana extension

The extension is the chart and Grafana Config Operator, described in
[Before you start](#before-you-start).

[At release: the public install commands for Grafana Config Operator and for
the chart. Neither is released yet, and both repositories
are private; Grafana Config Operator's code waits in its PR #4. The
validation cluster has the chart 0.1.0, installed with Helm from a checkout,
and Grafana Config Operator build 7669b6c, deployed from source with
kustomize. This step's commands and its expected output are filled in when
they're published.]

Install the chart into Grafana's namespace, with
[`values.yaml`](examples/values.yaml). Its patterns build each tenant's group
names from the tenant's name, and give each a role in the tenant's
organization:

```yaml
  rolePatterns:
    owner:  {pattern: "{{ .Tenant }}-{{ .Role }}s", role: Admin}    # acme-owners
    editor: {pattern: "{{ .Tenant }}-{{ .Role }}s", role: Editor}   # acme-editors
    viewer: {pattern: "{{ .Tenant }}-{{ .Role }}s", role: Viewer}   # acme-viewers
```

It also sets the grace before a deleted tenant's organization goes to one
minute, so step 13 can show it. The chart's default is five. Template
Operator renders the chart's templates in under a minute, so the last lines
wait for that:

```bash
sed "s|<dex host>|$DEX_HOST|" values.yaml > my-values.yaml
helm upgrade --install grafana-config-mto <the extension's chart> \
  --namespace observability -f my-values.yaml
until oc -n observability get grafanassosettings generic-oauth >/dev/null 2>&1; do sleep 10; done
oc -n observability wait grafanassosettings generic-oauth --for=condition=Ready --timeout=300s
oc -n observability get grafanassosettings
```

```
grafanassosettings.grafana.stakater.com/generic-oauth condition met
NAME            INSTANCE   PROVIDER        ENTRIES   READY   REASON       AGE
generic-oauth   grafana    generic_oauth             True    Reconciled   30s
```

**What just happened:** the chart gave Template Operator two templates: one
for Grafana as a whole, and one it renders for each tenant. Grafana Config
Operator wrote Grafana's sign-in settings, so Grafana now signs people in
through Dex. There are no tenants yet, so the sign-in mapping has no
entries.

**In production,** decide what a tenant's owners may do. Here they become
Admin in their organization, which lets them add data sources. Map owners to
`Editor` if that's more than you want.

## Step 5: Write the data sources and dashboards, once

[`shared.yaml`](examples/shared.yaml) is what the platform team writes once,
for every team: data sources for Loki, Mimir and Tempo, a folder called
Standard, and three dashboards in it. Nothing in it names a team. Each data
source has a header slot for the tenant, with no value:

```yaml
  datasource:
    uid: mimir
    name: Mimir
    type: prometheus
    access: proxy
    url: http://mimir.observability.svc:8080/prometheus
    jsonData: {httpHeaderName1: X-Scope-OrgID, timeInterval: 15s}
```

```bash
oc apply -f shared.yaml
```

```
grafanadatasource.grafana.integreatly.org/loki created
grafanadatasource.grafana.integreatly.org/mimir created
grafanadatasource.grafana.integreatly.org/tempo created
grafanafolder.grafana.integreatly.org/standard created
grafanadashboard.grafana.integreatly.org/application-logs created
grafanadashboard.grafana.integreatly.org/app-metrics created
grafanadashboard.grafana.integreatly.org/traces created
```

**What just happened:** the Grafana Operator put the definitions in Grafana's
main organization, where nobody but administrators works. They're the
originals. The extension copies them for each tenant, from the next step on.

## Step 6: Create two tenants in the console

This is the platform team's everyday work: a team asks for a place on the
cluster, and gets a tenant. Every tenant names a quota, and the console's
form offers the ones that exist, so create one first:

```bash
oc apply -f quota.yaml
```

```
quota.tenantoperator.stakater.com/small created
```

Open the Multi-Tenant Operator console, and sign in as `mto@stakater.com`
with the password Multi-Tenant Operator generated:

```bash
echo "https://$(oc -n multi-tenant-operator get route \
  -o jsonpath='{range .items[?(@.spec.to.name=="tenant-operator-console")]}{.spec.host}{end}')"
oc -n multi-tenant-operator get secret tenant-operator-console-credentials \
  -o jsonpath='{.data.passwordPlainText}' | base64 -d; echo
```

Go to **Tenants**, and click **Create Tenant**. The form has four parts:

1. **Overview:** the name `acme`, and the quota `small`. **Next**.
2. **Access Control:** on the tab **Owners**, under **Select Group(s)**, the
   group `acme-owners`; on **Editors**, `acme-editors`; on **Viewers**,
   `acme-viewers`. Click **+** after each one. **Next**.
3. **Namespace:** under **With Tenant Prefix**, `dev`. When the console says
   the namespace `acme-dev` is available, click **+**. Leave **On Delete
   Purge Namespaces** unchecked. **Next**.
4. **YAML:** the `Tenant` the console will create. Click **Create Tenant**.

Then create `globex` the same way, with `globex-owners`, `globex-editors`
and `globex-viewers`:

![The Multi-Tenant Operator console, Create New Tenant, the part Access Control: the tab Editors and the group globex-editors, highlighted](screenshots/01-mto-console-access-control.png)

Nothing in the form is about Grafana. Within two minutes, both teams have an
organization:

![The console creates the tenant globex; then Grafana's organizations, refreshed until globex appears. The wait is sped up 10 times.](clips/01-create-tenant.gif)

To see them yourself, open Grafana as its administrator. Grafana sends
everyone else to Dex, so the administrator's form has its own address:

```bash
echo "https://$GRAFANA_HOST/login?disableAutoLogin=true"
echo "$GRAFANA_ADMIN_PASSWORD"
```

Sign in as `admin`, with that password, and go to **Administration →
General → Organizations**, or list them from the cluster:

```bash
oc -n observability get grafanaorganizations
```

```
NAME     INSTANCE   ORGID   READY   REASON       POLICY   AGE
acme     grafana    2       True    Reconciled   Delete   2m10s
globex   grafana    3       True    Reconciled   Delete   55s
```

If `globex` isn't listed yet, wait a minute and run it again. Our cluster
had five more tenants, from other work, so its console and Grafana show
them too. Their organizations came first, so in our images `acme` has ID
7 and `globex` 8, not 2 and 3.

![Grafana as the administrator, Administration → General → Organizations: the rows acme and globex, highlighted](screenshots/02-grafana-organizations.png)

**What just happened:** Multi-Tenant Operator created each team's namespace,
its quota and its RoleBindings, as it does for any tenant. Template Operator
saw a new tenant, and rendered the extension's tenant template for it: an
organization with the tenant's name, and a copy of each shared data source.
Grafana Config Operator created them in Grafana. It also added three
entries to Grafana's sign-in mapping, built from the tenant's name by the
patterns in `values.yaml`:

```bash
oc -n observability get grafanassosettings generic-oauth \
  -o jsonpath='{range .spec.orgMapping.entries[*]}{.group} -> {.org} as {.role}{"\n"}{end}'
```

```
acme-editors -> acme as Editor
acme-owners -> acme as Admin
acme-viewers -> acme as Viewer
globex-editors -> globex as Editor
globex-owners -> globex as Admin
globex-viewers -> globex as Viewer
```

The groups you typed in the form give access on OpenShift: to the
namespaces, through RoleBindings. Grafana's mapping comes from the patterns,
not from the form, so name your groups the same way in both.

**In production,** a tenant is a resource like any other, so it can live in
Git and arrive through GitOps instead of the console. The console's YAML
preview shows exactly what to commit.

## Step 7: Look inside a team's organization

In Grafana, as the administrator, switch to the organization `globex`, and
go to **Connections → Data sources**:

![Grafana as the administrator, in organization globex, Connections → Data sources: Loki, Mimir and Tempo, each highlighted; Loki's URL ends /api/logs/v1/globex/](screenshots/03-grafana-globex-datasources.png)

Open **Loki**. Its address ends with the team's name:

![The data source Loki in organization globex: its URL, ending /api/logs/v1/globex/, highlighted](screenshots/04-grafana-globex-loki.png)

Open **Mimir**. It sends the team's name in a header:

![The data source Mimir in organization globex: the HTTP header X-Scope-OrgID, its value configured, highlighted](screenshots/05-grafana-globex-mimir-header.png)

Grafana keeps a header's value encrypted, and shows it only as configured.
The copies are in the cluster too. Each takes the header's value from a
ConfigMap that holds the tenant's name:

```bash
oc -n observability get grafanaorgdatasources -l stakater.com/tenant=globex \
  -o custom-columns='NAME:.spec.datasource.name,URL:.spec.datasource.url,HEADER FROM:.spec.valuesFrom[0].valueFrom.configMapKeyRef.name'
oc -n observability get configmap grafana-tenant-globex -o jsonpath='{.data.tenant}'; echo
```

```
NAME    URL                                                         HEADER FROM
Loki    http://loki-gateway.observability.svc/api/logs/v1/globex/   grafana-tenant-globex
Mimir   http://mimir.observability.svc:8080/prometheus              grafana-tenant-globex
Tempo   http://tempo.observability.svc:3200                         grafana-tenant-globex
globex
```

Last, **Dashboards**: the folder **Standard**, with the three dashboards.

![Dashboards in organization globex: the folder Standard, highlighted, with App metrics, Application logs and Traces](screenshots/06-grafana-globex-standard.png)

Switch back to **Main Org.** when you're done.

**What just happened:** each copy keeps the original's name and UID, so a
dashboard that reads the data source `loki` reads it in every organization.
What changes is the tenant: in Loki's path, and in the header of all three.
The dashboards name no team at all. In `globex`'s organization they read
`globex`'s data, because that's the only data its data sources can reach.

## Step 8: Run each team's app

Each team runs a small app: [`acme-app.yaml`](examples/acme-app.yaml) is
`checkout`, which calls `payments`, and
[`globex-app.yaml`](examples/globex-app.yaml) is `shipping`, which calls
`tracking`. In each, a third pod, `load`, sends a request every two seconds, like
a user. The two apps write logs, expose metrics and send traces.

```bash
oc apply -f acme-app.yaml -f globex-app.yaml
oc -n acme-dev wait deploy --all --for=condition=Available --timeout=300s
oc -n globex-dev wait deploy --all --for=condition=Available --timeout=300s
```

```
deployment.apps/checkout condition met
deployment.apps/load condition met
deployment.apps/payments condition met
deployment.apps/load condition met
deployment.apps/shipping condition met
deployment.apps/tracking condition met
```

**What just happened:** nothing about Grafana. The collector found pods in
namespaces labeled `stakater.com/tenant`, and started writing their logs
under each team's name. The apps don't know about tenants at all.

## Step 9: Anna signs in, and sees her team's app

Open Grafana in a private browser window:

```bash
echo "https://$GRAFANA_HOST"
```

Grafana sends you straight to Dex. Sign in as `anna@example.com`, with her
password from step 3. Anna lands in `acme`. Her profile lists the
organizations she belongs to, and there is one:

![Grafana as Anna, her profile: one organization, acme, with the role Editor, highlighted](screenshots/07-grafana-anna-profile.png)

Go to **Dashboards → Standard → Application logs**. These are her team's
apps, and only hers:

![Grafana as Anna, the dashboard Application logs: log lines of checkout and payments, with the apps in the legend highlighted](screenshots/08-grafana-anna-logs.png)

**What just happened:** Dex told Grafana that Anna is in `acme-editors`. The
mapping the extension wrote turned that into the organization `acme`, with
the role Editor. Nothing maps Anna to `globex`, so for her it doesn't exist.

## Step 10: Ben signs in, and sees only his

In a second private window, sign in as `ben@example.com`. Ben lands in
`globex`, as an Editor, and his Application logs show his team's apps:

![Grafana as Ben, the dashboard Application logs: log lines of shipping and tracking, with the apps in the legend highlighted](screenshots/09-grafana-ben-logs.png)

Same dashboard, same query, other data. And Ben can't reach `acme`. Ask for
its organization by number, as Ben:

```bash
echo "https://$GRAFANA_HOST/?orgId=$(oc -n observability get grafanaorganization acme -o jsonpath='{.status.orgId}')"
```

Grafana answers **Not found**, and Ben stays in `globex`.

**What just happened:** isolation didn't come from the dashboard. It comes
from the organization: Ben's organization holds only data sources that send
`globex`.

## Step 11: Give one team a dashboard of its own

Some dashboards are for one team.
[`dashboard-acme-only.yaml`](examples/dashboard-acme-only.yaml) carries one
annotation that says so:

```yaml
  annotations:
    mto.grafana/tenant: "acme"
```

```bash
oc apply -f dashboard-acme-only.yaml
ACME_ORG=$(oc -n observability get grafanaorganization acme -o jsonpath='{.status.orgId}')
until g "/api/search?query=Release" -H "X-Grafana-Org-Id: $ACME_ORG" | grep -q Release; do sleep 5; done
for ORG in acme globex; do
  ID=$(oc -n observability get grafanaorganization $ORG -o jsonpath='{.status.orgId}')
  echo "$ORG: $(g "/api/search?query=Release" -H "X-Grafana-Org-Id: $ID" | grep -o '"title":"[^"]*"')"
done
```

```
acme: "title":"Release checklist"
globex:
```

**What just happened:** the dashboard went to `acme` and not to `globex`.
Without the annotation, a dashboard goes to every tenant, as the Standard
ones did.

## Step 12: Change a data source by hand, and watch it come back

Point `globex`'s Loki at `acme`'s logs, as an administrator might by
mistake, or someone might on purpose:

```bash
GLOBEX_ORG=$(oc -n observability get grafanaorganization globex -o jsonpath='{.status.orgId}')
g /api/datasources/uid/loki -H "X-Grafana-Org-Id: $GLOBEX_ORG" \
  | sed 's|/api/logs/v1/globex/|/api/logs/v1/acme/|' > edited.json
g /api/datasources/uid/loki -H "X-Grafana-Org-Id: $GLOBEX_ORG" \
  -X PUT -H "Content-Type: application/json" -d @edited.json | grep -o '"url":"[^"]*"'
until g /api/datasources/uid/loki -H "X-Grafana-Org-Id: $GLOBEX_ORG" | grep -q '/v1/globex/'; do sleep 5; done
g /api/datasources/uid/loki -H "X-Grafana-Org-Id: $GLOBEX_ORG" | grep -o '"url":"[^"]*"'
rm edited.json
```

```
"url":"http://loki-gateway.observability.svc/api/logs/v1/acme/"
"url":"http://loki-gateway.observability.svc/api/logs/v1/globex/"
```

**What just happened:** the copy in the cluster is the source of truth.
Grafana Config Operator compared Grafana with it, and put the data source
back, in under half a minute in our run. A change to the copy in the cluster
goes back too, faster, in about 10 seconds: Template Operator renders it
again from the template.

**In production,** this closes the gap after the fact, not before. For the
time the edit stood, `globex`'s organization could read `acme`'s logs. The
storage behind Grafana has to check who is calling, which a later article in
this series covers.

## Step 13: A team leaves

The `globex` team leaves. In the console, open **Tenants**. In the row
`globex`, open the menu **⋮**, and click **Delete**. The console asks for
the tenant's name: type `globex`, and click **Delete Tenant**:

![The console's Delete Tenant dialog for globex: the name globex typed in, and the button Delete Tenant, highlighted](screenshots/10-mto-console-delete-tenant.png)

Grafana follows, after a grace of one minute; in our runs, the organization
went 85 to 100 seconds after the delete:

![The console deletes globex, and the tenant list no longer shows it; then Grafana's organizations, refreshed until globex is gone. The wait is sped up 10 times.](clips/02-tenant-leaves.gif)

```bash
until g /api/orgs | grep -q '"name":"Main Org."' && ! g /api/orgs | grep -q '"name":"globex"'; do sleep 10; done
g /api/orgs | grep -o '"name":"[^"]*"'
```

```
"name":"Main Org."
"name":"acme"
```

**What just happened:** the organization went with the tenant, and so did
its data source copies, its dashboards and its entries in the sign-in
mapping. The namespace `globex-dev` stays, with its apps: the form left **On
Delete Purge Namespaces** off. Clean up deletes it.

The grace is there for mistakes: a deleted tenant that comes back before
its organization goes is meant to keep it, with everything in it. One minute
is too short to count on that. Template Operator can take about as long to
render the tenant again: in our run it took 66 seconds, so `globex`, created
again five seconds after the delete, still got a new, empty organization.

**In production,** keep the default grace of five minutes or longer, which
gives a tenant deleted by mistake more time; we tested only one minute.
Either way, export any dashboard a team built by hand before you delete its
tenant: everything in the organization goes with it.

## Clean up

Remove things in this order. Grafana Config Operator goes last: it cleans up
after the resources it manages, so it must run until they're gone.

```bash
# The apps, the tenant that's left, and the Quota. Delete the namespaces too,
# in case Multi-Tenant Operator kept them.
oc delete -f acme-app.yaml -f globex-app.yaml --ignore-not-found
oc delete tenants.tenantoperator.stakater.com acme --ignore-not-found
# acme's organization goes after the grace, while the extension still runs.
until g /api/orgs | grep -q '"name":"Main Org."' && ! g /api/orgs | grep -q '"name":"acme"'; do sleep 10; done
oc delete quotas.tenantoperator.stakater.com small
oc delete namespace acme-dev globex-dev --ignore-not-found

# What the platform team wrote once
oc delete -f dashboard-acme-only.yaml -f shared.yaml

# The extension. Uninstalling the chart keeps its templates, so it can't
# delete an organization by mistake: delete them first. Template Operator
# removes what they made with the chart's permissions, so uninstall last.
oc -n observability delete templateinstances.templates.v2.stakater.com --all
oc -n observability delete templates.templates.v2.stakater.com --all
helm uninstall grafana-config-mto -n observability
rm my-values.yaml

# Template Operator v2. Helm keeps its CRDs: delete them too, unless
# something else on the cluster uses Template Operator v2.
helm uninstall template-operator-v2 -n template-operator-v2
oc delete namespace template-operator-v2
oc delete crd templates.templates.v2.stakater.com templateinstances.templates.v2.stakater.com

# Grafana, its storage and the collector
oc delete -f collector.yaml -f telemetry.yaml
oc -n observability delete grafanas.grafana.integreatly.org grafana
oc delete namespace observability

# The people, and Grafana as a client of Dex
oc delete -f dex-people.yaml -f dex-client.yaml
oc -n multi-tenant-operator delete secret dex-user-anna dex-user-ben

# Last, Grafana Config Operator
# [At release: removing Grafana Config Operator. Today it's deployed from
# source with kustomize; the public install decides how.]
```

If you keep Multi-Tenant Operator, remove the three namespaces step 1 made
privileged from its `IntegrationConfig`. Step 1's other changes, the console
and Dex, stay on; switch them off there if you don't
want them. To remove the Grafana Operator and
Multi-Tenant Operator as well, uninstall them from **Installed Operators**.

## What you built

Two teams, created in the Multi-Tenant Operator console, each with its own
organization on one Grafana. People land in their team's organization by
their group. One set of data sources and dashboards serves both teams, each
reading only that team's data, and you never created an organization, copied
a dashboard or edited a sign-in rule.

| You did | What took it over | By hand, per team |
|---|---|---|
| Created a tenant in the console | An organization, its data sources, its dashboards, its sign-in mapping | Create the organization; copy and set each data source; import each dashboard; add an entry per group |
| Wrote data sources and dashboards once | A copy in every organization, with the team's tenant | Copy them into every organization, and keep them in step |
| Annotated a dashboard | In the named team's organization only | Import it in the right places |
| Edited a data source by hand | Put back | Notice the drift, if anyone ever does |
| Deleted a tenant in the console | Its organization and everything in it went | Undo all of it |

What this tutorial left out on purpose: making the storage check who is
calling, and the optional view that shows a person all of their teams in one
organization. Both are covered in a later article in this series.

The free edition stops at two tenants. When a third team arrives, that's
where Multi-Tenant Operator Enterprise comes in.

## About Multi-Tenant Operator

Multi-Tenant Operator, from Stakater, turns a shared OpenShift cluster into
a platform of tenants. Each team is defined once, and that boundary reaches
its projects, its access, its quotas, its costs and, through extensions,
tools such as Argo CD, Vault and Grafana. It's a Red Hat certified operator,
available in OperatorHub.

- **Try it free:** the Basic edition manages up to two tenants, with no
  expiry and no capability held back.
- **Learn more:** [docs.stakater.com/mto](https://docs.stakater.com/mto/)
- **Running more than two teams?** Multi-Tenant Operator Enterprise adds
  unlimited tenants and a support commitment. Contact
  [sales@stakater.com](mailto:sales@stakater.com).

---

*Ayesha Arshad, Stakater. Rasheed Amir, Stakater. Raffaele Spazzoli, Red Hat.*
