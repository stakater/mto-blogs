# Hands-on: one Grafana, an organization for every tenant

<!--
Outlet: Red Hat Developer (tutorial), then the Stakater blog, canonical link back.
Companion to post 9, "One Grafana, an organization for every tenant", which explains why.
Screenshots: each "Screenshot to capture" block is a slot, filled during the
validation run. The full list, with highlights, is in screenshots/README.md.

STATUS: DRAFT, written from 09-tenants-and-grafana/story.md. NOT YET
VALIDATED. No step below has run on OpenShift, so every expected output is
what we expect, not what we saw, and no version is claimed. The resources
follow the Grafana extension's README, user guide and test manifests
(v0.0.4) and the Multi-Tenant Operator docs. Step 4 cannot be followed by a
reader until the extension has a public install path. Every "[To confirm:
...]" is an open question from story.md. Do not submit until the validation
run has resolved each one, per docs/guidelines/tutorial.md.
-->

In [One Grafana, an organization for every tenant](../09-tenants-and-grafana/post.md),
we showed how a team defined once, as a tenant, gets its own organization on
a shared Grafana. This tutorial builds it, step by step.

By the end you'll have:

- two tenants, `acme` and `globex`, each with its own Grafana organization,
  created and kept up to date by Multi-Tenant Operator
- one data source and one dashboard, written once, present in both
  organizations and pointing at each team's own data
- Anna, on the `acme` team, signing in and landing in her team's
  organization, with no way into the other
- a hand edit undone, and a team leaving, each without touching Grafana

Allow about 90 minutes. [Validated on: the OpenShift, Grafana Operator and
extension versions, from the validation run.]

## Before you start

You need:

- An OpenShift 4 cluster, and `cluster-admin` on it.
- `oc`, `curl`, `openssl` and `htpasswd` on your machine. `htpasswd` comes
  with macOS; on Linux it's in the `httpd-tools` or `apache2-utils` package.
- A private browser window, for signing in as Anna.
- The example files:

  ```bash
  git clone https://github.com/stakater/mto-blogs.git
  cd mto-blogs/10-try-it-tenants-and-grafana/examples
  ```

Here's what you'll install:

| Component | Version | From | Job |
|---|---|---|---|
| Multi-Tenant Operator | [version] | Software Catalog (OperatorHub) | Owns the tenants, and runs the Dex that signs people in |
| Grafana Operator | [version] | Software Catalog (OperatorHub) | Runs Grafana, and holds the data source and dashboard definitions |
| Grafana extension for Multi-Tenant Operator | [version] | [To confirm: the public source] | Turns each tenant into a Grafana organization |

The Multi-Tenant Operator Basic edition is free with no expiry, and manages
up to two tenants. That's exactly what this tutorial uses.

If you followed an earlier tutorial in this series on this cluster, run its
clean-up first: this one uses the same tenant names, `acme` and `globex`.

## Step 1: Install Multi-Tenant Operator

In the OpenShift console, go to **Ecosystem → Software Catalog** (on older
versions, **Operators → OperatorHub**), search for **multi tenant**, and
install **Multi Tenant Operator** with the defaults. It installs into the
`multi-tenant-operator` namespace.

Switch on its console. The console signs people in through Dex, which
Multi-Tenant Operator runs, and this tutorial uses the same Dex for Grafana.
The first line waits until the operator has made its configuration:

```bash
until oc -n multi-tenant-operator get integrationconfig tenant-operator-config >/dev/null 2>&1; do sleep 10; done
oc -n multi-tenant-operator patch integrationconfig tenant-operator-config --type merge -p '{
  "spec": {
    "components": {"console": true},
    "accessControl": {"privileged": {"users": ["mto@stakater.com"]}}
  }}'
until oc -n multi-tenant-operator get dexconfig dex-operator-config >/dev/null 2>&1; do sleep 10; done
DEX_ISSUER=$(oc -n multi-tenant-operator get dexconfig dex-operator-config -o jsonpath='{.spec.issuer}')
echo "$DEX_ISSUER"
```

```
https://<the address of Dex on your cluster>
```

**What just happened:** Multi-Tenant Operator is running, with its console
and its Dex. `DEX_ISSUER` is where Dex signs people in. Later steps use it.

## Step 2: Run one Grafana

Grafana needs a home that no tenant owns. Create the namespace, then install
the operator that runs Grafana: in **Ecosystem → Software Catalog**, search
for **grafana**, and install **Grafana Operator** with the defaults.

```bash
oc create namespace telemetry
```

Give Grafana an address on the cluster's router, and create it:

```bash
APPS_DOMAIN=$(oc get ingresses.config/cluster -o jsonpath='{.spec.domain}')
GRAFANA_HOST=grafana-telemetry.$APPS_DOMAIN
sed "s|<grafana host>|$GRAFANA_HOST|" grafana.yaml | oc apply -f -
until oc -n telemetry get deploy/grafana-deployment >/dev/null 2>&1; do sleep 10; done
oc -n telemetry wait deploy/grafana-deployment --for=condition=Available --timeout=300s
```

```
grafana.grafana.integreatly.org/grafana created
deployment.apps/grafana-deployment condition met
```

The Grafana Operator made an administrator account for this Grafana. Keep
its password in a variable. It isn't printed:

```bash
GRAFANA_ADMIN_PASSWORD=$(oc -n telemetry get secret grafana-admin-credentials \
  -o jsonpath='{.data.GF_SECURITY_ADMIN_PASSWORD}' | base64 -d)
g() { curl -s -u "admin:$GRAFANA_ADMIN_PASSWORD" "https://$GRAFANA_HOST$1" "${@:2}"; }
g /api/orgs; echo
```

```
[{"id":1,"name":"Main Org."}]
```

**What just happened:** one Grafana is running, with only the organization
every Grafana starts with. `g` is a helper for the rest of the tutorial: it
calls Grafana's API as the administrator.

**In production,** Grafana's administrator password stays in a secret store,
and nobody calls the API with it by hand.

## Step 3: Create the people, and register Grafana with Dex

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

Note both passwords. You'll sign in as Anna in step 9.

Now make Grafana a client of Dex, with its own secret:

```bash
oc -n multi-tenant-operator create secret generic dex-grafana-client \
  --from-literal=client-secret="$(openssl rand -hex 24)"
sed "s|<grafana host>|$GRAFANA_HOST|" dex-client.yaml | oc apply -f -

sleep 15   # give Dex's restart time to start
until oc -n multi-tenant-operator rollout status deploy/dex --timeout=300s 2>/dev/null; do sleep 5; done
```

```
secret/dex-grafana-client created
client.auth.stakater.com/grafana created
deployment "dex" successfully rolled out
```

**What just happened:** Dex knows two people and their groups, and knows
Grafana as a tool that may ask it to sign people in. Grafana doesn't use it
yet.

**In production,** people and groups stay in your company's identity
provider, and Dex connects to it. Any provider that sends a `groups` claim
works with the extension.

## Step 4: Install the Grafana extension

The extension ships separately from Multi-Tenant Operator.

[To confirm with engineering: the public install command. The product
documentation says to contact Stakater until the extension is published.
This step, its expected output and the version in the table above are filled
in when it is.]

When it's running, its namespace exists:

```bash
oc get namespace mto-extension-grafana-system
```

```
NAME                           STATUS   AGE
mto-extension-grafana-system   Active   1m
```

## Step 5: Point the extension at Grafana

The extension needs to know three things: which Grafana to manage, how
people sign in, and how a tenant's groups become roles.

Sign-in details go into a Secret, next to the extension. The client secret
is read from Dex's Secret and never printed:

```bash
oc -n mto-extension-grafana-system create secret generic grafana-sso-credentials \
  --from-literal=issuer="$DEX_ISSUER" \
  --from-literal=clientId=grafana \
  --from-literal=clientSecret="$(oc -n multi-tenant-operator get secret dex-grafana-client -o jsonpath='{.data.client-secret}' | base64 -d)" \
  --from-literal=redirectUri="https://$GRAFANA_HOST/login/generic_oauth" \
  --from-literal=authUrl="$DEX_ISSUER/auth" \
  --from-literal=tokenUrl="$DEX_ISSUER/token" \
  --from-literal=apiUrl="$DEX_ISSUER/userinfo"
```

The rest is one resource,
[`grafana-extension.yaml`](examples/grafana-extension.yaml). Its patterns
build each group name from the tenant's name and the role:

```yaml
  tenantRoleMapping:
    owner:
      grafanaRole: admin
      pattern: "{{ .Tenant }}-{{ .Role }}s"     # acme-owners
    editor:
      grafanaRole: editor
      pattern: "{{ .Tenant }}-{{ .Role }}s"     # acme-editors
    viewer:
      grafanaRole: viewer
      pattern: "{{ .Tenant }}-{{ .Role }}s"     # acme-viewers
```

```bash
oc apply -f grafana-extension.yaml
sleep 30
oc -n mto-extension-grafana-system get grafanas.telemetry.tenantoperator.stakater.com
```

```
NAME                    AGE
mto-extension-grafana   30s
```

**What just happened:** the extension found the Grafana from step 2, and
wrote Grafana's sign-in settings to use Dex. There are no tenants yet, so
there are no organizations to map anyone to.

OpenShift now has two kinds called `Grafana`: the Grafana Operator's, which
is Grafana itself, and the extension's, which is its configuration. The
commands in this tutorial use the full name where it matters.

**In production,** decide what a tenant's owners may do. Here they become
Grafana's Admin in their organization, which lets them add data sources.
Set `grafanaRole: editor` for owners if that's more than you want.

## Step 6: Create two tenants, and get two organizations

[`tenants.yaml`](examples/tenants.yaml) holds two tenants and their quota.
Nothing in it mentions Grafana.

```bash
oc apply -f tenants.yaml
sleep 30
g /api/orgs; echo
```

```
[{"id":1,"name":"Main Org."},{"id":2,"name":"acme"},{"id":3,"name":"globex"}]
```

The extension reports each tenant in its own status:

```bash
oc -n mto-extension-grafana-system get grafanas.telemetry.tenantoperator.stakater.com \
  mto-extension-grafana -o jsonpath='{.status.tenantStatus.details}'; echo
```

An entry for each tenant, with a recent `lastSyncTime` and no `error`, means
it's in step.

Keep each organization's number. Later steps look inside them:

```bash
ACME_ORG=$(g /api/orgs/name/acme | sed 's/.*"id":\([0-9]*\).*/\1/')
GLOBEX_ORG=$(g /api/orgs/name/globex | sed 's/.*"id":\([0-9]*\).*/\1/')
echo "acme: $ACME_ORG   globex: $GLOBEX_ORG"
```

```
acme: 2   globex: 3
```

> 📷 **Screenshot to capture** (`01-grafana-organizations.png`): Grafana as the administrator, Administration → General → Organizations, with `Main Org.`, `acme` and `globex`.
> **Highlight:** the rows `acme` and `globex`.

**What just happened:** Multi-Tenant Operator created each team's namespace
and access, as it does for any tenant. The Grafana extension saw two tenants
and created an organization for each, with the tenant's name. It also added
each tenant's three groups to Grafana's sign-in mapping.

## Step 7: Write one data source, for every tenant

[`datasource.yaml`](examples/datasource.yaml) is one data source, in
Grafana's namespace. It has a header named `X-Scope-OrgID` and no value for
it:

```yaml
  datasource:
    uid: metrics
    name: Metrics
    type: prometheus
    jsonData:
      prometheusType: Mimir
      httpHeaderName1: "X-Scope-OrgID"
```

```bash
oc apply -f datasource.yaml
sleep 30
g /api/datasources -H "X-Grafana-Org-Id: $ACME_ORG" | tr ',' '\n' | grep -E '"(uid|name)"'
g /api/datasources -H "X-Grafana-Org-Id: $GLOBEX_ORG" | tr ',' '\n' | grep -E '"(uid|name)"'
```

```
"uid":"metrics-acme"
"name":"Metrics"
"uid":"metrics-globex"
"name":"Metrics"
```

> 📷 **Screenshot to capture** (`02-grafana-acme-datasource.png`): Grafana as the administrator, in organization `acme`, Connections → Data sources → Metrics, at the custom HTTP headers.
> **Highlight:** the header `X-Scope-OrgID`.

**What just happened:** the extension made a copy of the data source in each
organization. Both are called Metrics, so a dashboard reads the same in
every team. Each has its own UID, and the tenant's name as the value of the
header, which is how shared storage such as Mimir tells tenants apart.

[To confirm with engineering: the backend this tutorial points the data
source at. Until one is chosen, the URL in `datasource.yaml` is a
placeholder, and the dashboards in the next steps exist but show no data.]

**In production,** the tenant header is not a password. Put a gateway in
front of your storage that checks who is calling. That's covered in a later
article in this series.

## Step 8: Write one dashboard, for every tenant

[`dashboard.yaml`](examples/dashboard.yaml) is one dashboard. Its panel
reads from the data source `metrics`, with no tenant in sight:

```bash
oc apply -f dashboard.yaml
sleep 30
for ORG in "$ACME_ORG" "$GLOBEX_ORG"; do
  g "/api/dashboards/uid/team-overview" -H "X-Grafana-Org-Id: $ORG" \
    | grep -o '"uid":"metrics-[a-z]*"' | sort -u
done
```

```
"uid":"metrics-acme"
"uid":"metrics-globex"
```

**What just happened:** the extension put the dashboard into both
organizations, and repointed its panel from `metrics` to that organization's
own copy. You wrote one dashboard and never named a tenant.

## Step 9: Sign in as Anna

Open `https://$GRAFANA_HOST` in a private browser window, and choose the
sign-in through Dex:

```bash
echo "https://$GRAFANA_HOST"
```

> 📷 **Screenshot to capture** (`03-grafana-login.png`): the Grafana sign-in page.
> **Highlight:** the button that signs in through Dex.

Sign in as `anna@example.com`, with her password from step 3. Anna lands in
`acme`, as an Editor. Open the organization switcher: `acme` is the only
entry.

> 📷 **Screenshot to capture** (`04-grafana-anna-organization.png`): Grafana as Anna, the organization switcher, with `acme` as its only entry.
> **Highlight:** the organization `acme`, with the role Editor.

Go to **Dashboards**. The team overview is there, in the folder `Default`:

> 📷 **Screenshot to capture** (`05-grafana-anna-dashboard.png`): Grafana as Anna, the dashboards list of organization `acme`, with the shared dashboard.
> **Highlight:** the dashboard, and the organization name `acme`.

**What just happened:** Dex told Grafana that Anna is in `acme-editors`. The
mapping the extension wrote turned that into the organization `acme` with
the role Editor. Nothing maps Anna to `globex`, so for her it doesn't exist.

## Step 10: Give one team a dashboard of its own

Some dashboards are for one team.
[`dashboard-acme-only.yaml`](examples/dashboard-acme-only.yaml) carries one
annotation that says so:

```yaml
  annotations:
    mto.grafana/tenant: "acme"
```

```bash
oc apply -f dashboard-acme-only.yaml
sleep 30
g "/api/search?query=Release" -H "X-Grafana-Org-Id: $ACME_ORG" | grep -o '"title":"[^"]*"'
g "/api/search?query=Release" -H "X-Grafana-Org-Id: $GLOBEX_ORG" | grep -o '"title":"[^"]*"'
```

```
"title":"Release checklist"
```

**What just happened:** the dashboard went to `acme` and not to `globex`.
The second command prints nothing. Without the annotation, a dashboard goes
to every tenant.

## Step 11: Change a data source by hand, and watch it come back

Point `acme`'s data source somewhere else, as an administrator might by
mistake:

```bash
g /api/datasources/uid/metrics-acme -H "X-Grafana-Org-Id: $ACME_ORG" \
  | sed 's|"url":"[^"]*"|"url":"http://somewhere.else"|' > edited.json
g /api/datasources/uid/metrics-acme -H "X-Grafana-Org-Id: $ACME_ORG" \
  -X PUT -H "Content-Type: application/json" -d @edited.json >/dev/null
sleep 60
g /api/datasources/uid/metrics-acme -H "X-Grafana-Org-Id: $ACME_ORG" | grep -o '"url":"[^"]*"'
rm edited.json
```

```
"url":"http://metrics.telemetry.svc:8080/prometheus"
```

**What just happened:** the definition in the cluster is the source of
truth. The extension compared Grafana with it, and put the data source back.

## Step 12: Remove a team

The `globex` team leaves. Delete its tenant:

```bash
oc delete tenant globex
sleep 30
g /api/orgs; echo
```

```
[{"id":1,"name":"Main Org."},{"id":2,"name":"acme"}]
```

In Multi-Tenant Operator's console, the **Tenants** page shows the one team
that's left. Open the console's route, and sign in as `mto@stakater.com`
with the password Multi-Tenant Operator generated:

```bash
oc -n multi-tenant-operator get routes | grep console
oc -n multi-tenant-operator get secret tenant-operator-console-credentials \
  -o jsonpath='{.data.passwordPlainText}' | base64 -d; echo
```

> 📷 **Screenshot to capture** (`06-mto-console-tenants.png`): the Multi-Tenant Operator console, Tenants page, with `acme` only.
> **Highlight:** the row `acme`.

**What just happened:** the organization went with the tenant, and so did
its dashboards, its data source copy and its sign-in mapping. Ben can still
sign in, and finds nothing there.

**In production,** export any dashboard a team built by hand before you
delete its tenant. Today the organization is deleted with it.

## Clean up

Remove things in this order:

```bash
# The dashboards and the data source, then the tenants and their Quota.
# Multi-Tenant Operator keeps a deleted tenant's namespaces, so delete those too.
oc delete -f dashboard-acme-only.yaml -f dashboard.yaml -f datasource.yaml
oc delete tenant acme globex --ignore-not-found
oc delete quotas.tenantoperator.stakater.com small
oc delete namespace acme-dev globex-dev --ignore-not-found

# The extension's configuration and its sign-in Secret
oc delete -f grafana-extension.yaml
oc -n mto-extension-grafana-system delete secret grafana-sso-credentials

# Grafana
oc -n telemetry delete grafanas.grafana.integreatly.org grafana
oc delete namespace telemetry

# The people, and Grafana as a client of Dex
oc delete -f dex-people.yaml -f dex-client.yaml
oc -n multi-tenant-operator delete secret dex-user-anna dex-user-ben dex-grafana-client
```

To remove the extension, the Grafana Operator and Multi-Tenant Operator as
well, uninstall them from **Installed Operators**.

## What you built

Two teams, defined once on OpenShift, each with its own organization on one
Grafana. People land in their team's organization by their group. One data
source and one dashboard serve both teams, each pointing at that team's own
data, and you never created an organization, copied a dashboard or edited a
sign-in rule.

| You did | What took it over | By hand, per team |
|---|---|---|
| Created a tenant | An organization, and its sign-in mapping | Create the organization; add an entry per group |
| Wrote one data source | A copy per organization, with the tenant in its header | Copy it, and set the header |
| Wrote one dashboard | In every organization, repointed | Import it, and repoint every panel |
| Annotated a dashboard | In the named tenant's organization only | Import it in the right places |
| Edited a data source by hand | Put back | Nobody notices |
| Deleted a tenant | Its organization and content went with it | Undo all of it |

What this tutorial left out on purpose: the storage behind the data source.
Keeping each team's logs, metrics and traces apart there, with every query
checked, is covered in a later article in this series. It also left out the
optional view that shows a person all of their teams in one organization.

The free edition stops at two tenants. When a third team arrives, that's
where Multi-Tenant Operator Enterprise comes in.

## About Multi-Tenant Operator

Multi-Tenant Operator, from Stakater, turns a shared OpenShift cluster into
a platform of tenants. Each team is defined once, and that boundary reaches
its projects, its access, its quotas, its costs and, through extensions,
tools such as Argo CD and Vault. It's a Red Hat certified operator, available
in OperatorHub.

- **Try it free:** the Basic edition manages up to two tenants, with no
  expiry and no capability held back.
- **Learn more:** [docs.stakater.com/mto](https://docs.stakater.com/mto/)
- **Running more than two teams?** Multi-Tenant Operator Enterprise adds
  unlimited tenants and a support commitment. Contact
  [sales@stakater.com](mailto:sales@stakater.com).

---

*Ayesha Arshad, Stakater. Rasheed Amir, Stakater. Raffaele Spazzoli, Red Hat.*
