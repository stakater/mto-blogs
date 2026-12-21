# Demo video: an API gateway for each tenant

The demo video, recorded from a real run of the [tutorial](../post.md). It
follows the [video guideline](../../docs/guidelines/video.md) and the
[Argo CD video plan](../../06-try-it-tenants-and-argocd/video/plan.md).

## What we want

**The whole tutorial, on screen, driven from the Multi-Tenant Operator
Console.** The platform team creates two tenants in the console. Team A asks
for its gateway and publishes an API by filling in two forms. A caller with
the right token gets through, and every other call is refused. Team B gets
its own gateway, and can't use Team A's host.

One recording of the whole tutorial, cut into three versions, each with its
own narration:

| Version | Length | For | Where |
|---|---|---|---|
| **Demo, the main cut** | About 4 minutes | Platform leads and architects who decide | YouTube, the posts, sales |
| **Full walkthrough** | About 18 minutes, a chapter per step | The engineer who tries it | YouTube, linked from the tutorial |
| **Short cut** | About 75 seconds | Feeds, mostly muted | LinkedIn, YouTube Shorts |

**They all leave the viewer knowing:**

- A team gets its own API gateway from a form in the Multi-Tenant Operator
  Console, with no YAML.
- The token check, the allowed-API rule and the header filter are in every
  gateway, and no team can switch them off.
- Only the team's gateway reaches its services, and a team can publish only
  on its own host names.
- Multi-Tenant Operator comes from Stakater, and the Basic edition is free
  for two tenants.

**In:** tutorial steps 1 to 10. **Out:** clean-up, because it shows nothing
new.

## How every chapter runs

Use the rhythm from the [first video plan](../../02-try-it-tenants-and-vault-enterprise/video/plan.md#how-every-chapter-runs):
card, why, do, wait (sped up and labeled), show it running, what happened,
"In production" caption where the tutorial has one, beat.

## On screen

Every change is a scene with a before and an after, following the
[recording guideline](../../docs/guidelines/recording.md). List the beats in
`video/recording.md`, with the guideline's scene table.

- **Console scenes** (steps 3 to 6, and 10): the browser, with the
  tutorial's highlights drawn in the page as the scene reaches each element.
- **Terminal scenes** (steps 1, 2, and 7 to 9): scripted, so they can be
  re-recorded with the same pacing.
- **Split screen at the key moment** (step 4): the console's Create Instance
  drawer on the left; on the right, the terminal watches the gateway pods
  start in `team-a-dev`.

## The demo: the main cut

| # | Part | From the recording | Narration (draft) | Time |
|---|---|---|---|---|
| 1 | **Cold open** | The console's Template Instances page with `api-gateway` and `orders`; a call that returns 200, then one that returns 403 | "Two teams, two API gateways. Each team asked for its gateway in a form, and wrote no security rule." | 0:15 |
| 2 | **The problem** | Title card; the explainer's table of the work by hand | "A gateway for each team keeps each team's limits and failures its own. But each one is a lot of mesh configuration that someone writes, and keeps safe, by hand." | 0:25 |
| 3 | **Setup** | Steps 1 and 2 as one fast, labeled sequence: Multi-Tenant Operator and its console, OpenShift Service Mesh, Red Hat build of Keycloak, the extension | "Multi-Tenant Operator, free for two tenants. OpenShift Service Mesh. Red Hat build of Keycloak. And the API gateway extension for Multi-Tenant Operator." | 0:45 |
| 4 | **Two tenants, from the console** | Step 3: the Create Tenant drawer; the Tenants page | "The platform team creates two tenants in Multi-Tenant Operator's console. Each tenant gets a namespace in the mesh." | 0:35 |
| 5 | **A gateway from a form** | Step 4: the Create Instance drawer, one parameter; the split screen as the gateway pods start | "Team A asks for its gateway: one template, one parameter. Multi-Tenant Operator makes the gateway, with the token check and the platform's filters already in it." | 0:40 |
| 6 | **An API from a form** | Steps 5 to 7: the drawer for `orders`; the Template Instances page; the Graph tab; the call returns 200 | "Team A publishes its API the same way: a host, a path and a service. A caller with the right token gets through." | 0:40 |
| 7 | **What it refuses** | Steps 8 and 9: 403, 401, 403, 429; the direct call refused | "No token, a bad token, the wrong API, too many calls: each one is refused before it reaches the service. And no pod can go round the gateway." | 0:35 |
| 8 | **Team B stays out** | Step 10: Team B's gateway; `orders-copy` refused in its status; its own route refused; the traffic graph | "Team B gets its own gateway the same way. It can't publish on Team A's host, and it can't go round the template." | 0:30 |
| 9 | **Close** | End card: "Try it free", the tutorial link, the docs link, the Stakater logo | "Every step is in the tutorial, linked below. Try it free, on your own cluster." | 0:15 |

## The full walkthrough: chapters

| # | Chapter | Do | Show it running |
|---|---|---|---|
| 0 | **Cold open** | – | Template Instances page; a 200 and a 403 |
| 1 | **The problem** | – | Title card; the table of the work by hand |
| 2 | **Step 1: Install the operators** | Software Catalog; the IntegrationConfig patch; console sign-in | Installed Operators "Succeeded"; the console's Tenants page, empty |
| 3 | **Step 2: Install the extension** | Redis, Keycloak, `helm install`, the quota | The Template list |
| 4 | **Step 3: Create two tenants** | The Create Tenant drawer, twice | Tenants page; the namespace labels |
| 5 | **Step 4: team-a asks for its gateway** | The Create Instance drawer | **Split screen:** the gateway pods start; status `ok` |
| 6 | **Step 5: Publish the orders API** | The echo service; the Create Instance drawer | The API's status |
| 7 | **Step 6: See it in the console** | Template Instances page; the Graph tab | Both requests and their status; the graph |
| 8 | **Step 7: Call the API** | Get a token; call | 200 and the echoed headers |
| 9 | **Step 8: See what the gateway refuses** | The four calls; the forged header | 403, 401, 403, 429; the header replaced |
| 10 | **Step 9: Only the gateway reaches the backend** | The direct call from `team-b-dev` | 403 |
| 11 | **Step 10: Give team-b its own gateway** | Two drawers; the hand-written route | The refused API in status; the admission refusal; the traffic graph |
| 12 | **Close** | – | "What you built"; the end card |

Narration for the walkthrough: after the main cut's script is agreed.

## The short cut

Parts 4 to 7 of the main cut, with captions burned in. Narration optional.

## Steps to make it

Follow the ten steps in the [first video plan](../../02-try-it-tenants-and-vault-enterprise/video/plan.md#steps-to-make-it):
agree the script, a clean cluster, tools, recording scripts, dry run, reset
and record, voiceover, assemble, review, publish.

## Open questions

- Does the console's Create Instance drawer create the gateway's requests?
  They use Template Operator v2. To confirm before the dry run.
- Who signs in for Team A's scenes: the console admin, as in post 6, or Team
  A's owner? Team A's owner tells the story better, if the console allows it.
- What does the tenant's Graph tab show for the gateway's objects?
