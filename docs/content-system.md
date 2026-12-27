# Content system

How every piece of a topic, from a post on X to the written tutorial, is
built from the same small parts, so that what we prove once serves every
format.

[content-strategy.md](content-strategy.md) says **what** we publish for a
topic and where: the explainer, the tutorial, the video, the channels. This
page says **how the pieces are built and how they connect**.

## The idea in one paragraph

We don't write one long text and cut it up. We keep a library of
**blocks**, each one idea with its proof, and every piece of a topic is
assembled from them: the explainer, the written tutorial, the video
tutorial and its cuts, the social posts. A fact is fixed once, in its
block, and every piece that uses it can be found and updated.

## The layers

```mermaid
flowchart TB
    S["Sources<br/>extension repos and tests · product docs<br/>sales decks · customer calls"]
    B["Blocks<br/>one idea each, with its proof and status"]
    T["Topic<br/>one question, answered in pieces"]
    S --> B
    B --> T
    T --> EX["Explainer (why)"]
    T --> WT["Written tutorial (how)"]
    EX --> TALK["Talk or deck"]
    WT --> VT["Video tutorial: the full walkthrough"]
    VT --> DEMO["Demo video: 3 to 5 minutes"]
    DEMO --> CLIP["Short clip: 30 seconds"]
    B --> LI["LinkedIn post (one block)"]
    LI --> X["Post on X (one line)"]
```

| Layer | What it is | Where it lives |
|---|---|---|
| **Sources** | What's true. Each extension's README and end-to-end suite, the product docs, the `mto-sales` decks, customer conversations | Their own repositories |
| **Blocks** | The smallest thing that's true on its own and can be proven | [`blocks/`](../blocks/), one file each |
| **Topic** | One question platform teams ask, answered in pieces that point to each other | The topic folders, planned in [content-strategy.md](content-strategy.md) |
| **Pieces** | What readers and viewers see | The topic folders, and the channels |

## Blocks

A block is one idea, small enough to stand alone, with what proves it.

| Type | What it is | Example from this series |
|---|---|---|
| **Scene** | A situation the reader recognizes | Forty teams, one cluster, territories marked with tape |
| **Problem** | A cost or a way things break, shown | One team on twelve clusters: 5,760 objects by hand |
| **Concept** | An idea, named | "A namespace is tape on the floor. A tenant is walls, a door and a key" |
| **Pattern** | A design that repeats across tools | "The hub decides where a team exists; Multi-Tenant Operator decides what it is there" |
| **Demo** | Something the reader can do and see | Ben edits a guardrail and is refused |
| **Number** | A count or a measure, with how it was counted | Ten teams, three signals, eight dashboards: about 150 objects by hand, 11 definitions with the extension |
| **Diagram** | A picture of a flow or a structure | The sequence from Tenant to AppProject to a refused deploy |
| **Screenshot** | A screen that shows the product's work | Anna's organization switcher, showing only `acme` |
| **Limit** | What isn't there, said plainly | "The tenant header is not authentication" |

### What every block carries

Each block is a Markdown file in `blocks/`, started from the
[block template](templates/block.md), with four fields at the top:

| Field | What it holds |
|---|---|
| `status` | `tested` (an end-to-end test or a validation run proves it), `runs` (released, not yet proven in our run), `designed` (in a design, not built) or `idea` |
| `source` | Where it's proven: a test, a docs page, a validation run, a deck |
| `used-in` | Every piece that uses it, by path |
| `topics` | The topics it belongs to |

Three rules:

1. **A piece never claims more than its blocks' status.** A `designed` block
   can appear only in a piece that says it's a design, like the gated Quay
   draft.
2. **One idea per block.** If it needs "and", it's two blocks.
3. **Blocks are harvested, not invented.** They come out of a validation
   run, a test, a doc or a deck. We don't write blocks ahead of the proof.

## Pieces, and what they're built from

| Piece | Reader | Built from | Length |
|---|---|---|---|
| **Post on X** | Anyone scrolling | One line of one block | One to three sentences |
| **LinkedIn post** | Platform leads, in their feed | One block: a scene, a concept or a number | 150 to 300 words |
| **Short clip** | Feeds | One demo block, cut from the demo video | 30 seconds |
| **Demo video** | Deciders, and people who don't read | The strongest demos, cut from the video tutorial | 3 to 5 minutes |
| **Video tutorial** | Engineers who'd rather watch | The written tutorial, recorded in one run, step by step | As long as the tutorial |
| **Written tutorial** | The engineer trying it | Demos, screenshots, limits | As long as the steps need |
| **Explainer** | The people deciding | A scene, problems, a concept, a pattern, a diagram, limits | 1,500 to 2,000 words |
| **Talk or deck** | A room | The explainer's argument, with its diagram and demos | 20 to 40 minutes |

**The written tutorial is the source of truth.** The video tutorial is
recorded from a run of it, the demo and the clip are cut from that
recording, and the explainer claims only what it proves, as
[content-strategy.md](content-strategy.md) says. How videos are planned and
recorded is in the [video](guidelines/video.md) and
[recording](guidelines/recording.md) guidelines.

**Extraction isn't copy and paste.** Each format has its own reader and
rhythm. Blocks save the research and the proof, never the writing: every
piece is still written for its reader. The LinkedIn rules in `mto-sales`
(`linkedin/README.md`) are a good example of a format with its own grammar.

## Shelf life decides where a block goes

| Shelf life | What | Where it belongs |
|---|---|---|
| **Years** | The why, the concepts, the patterns | Explainers and talks |
| **Months** | One tool's argument and its limits | Explainers |
| **Weeks** | Commands, versions, screenshots | Written and video tutorials, in this repository |
| **Days** | One sharp line | LinkedIn, X |

So an explainer stays true when OpenShift ships a new version, and only the
tutorial and its video need re-doing.

## When a fact changes

```mermaid
sequenceDiagram
    autonumber
    participant Src as Source (a test, a doc)
    participant Blk as Block
    participant Pc as Pieces in used-in
    Src->>Blk: the fact changes: a feature ships, a limit goes away
    Blk->>Blk: update the claim, the status and the source
    Blk->>Pc: every piece listed in used-in is checked
    Pc->>Pc: published pieces get a correction or an update note
```

A block whose source is a tutorial changes when the tutorial changes. If a
step changes, the tutorial changes first, then the video is re-recorded.

## How a topic feeds the system

The [stages for a topic](content-strategy.md#how-a-topic-is-made) stay as
they are. One step is added after the validation run: **harvest the
blocks**. Every demo, screenshot, number and limit the run proved becomes a
block, with `status: tested` and the run as its source. The topic's social
posts and video cuts are then built from those blocks.

## What we don't do yet

- **No tooling.** A folder and four fields are enough. We automate only when
  doing it by hand starts to hurt, such as checking `used-in` across many
  pieces.
- **No blocks for things that aren't built.** Designs stay in their
  extension repositories until they're built and tested.
