# Publishing plan for the book

Who to approach, in what order, and when. The book's outline is in
[spine.md](spine.md).

**Status:** proposal, for the three authors to agree. Facts about
publishers and events were checked on 2026-12-09; sources are at the end.
Where something is from memory, not a source, it says so.

## The decision that shapes everything

There are two different kinds of book here, and they pull in opposite
directions:

| | A sponsored e-book | A trade book |
|---|---|---|
| **Who pays** | Stakater, Red Hat, or both | Readers, through the publisher |
| **Multi-Tenant Operator** | Central, as in the posts | One implementation of a wider pattern. A publisher selling to readers won't take a book that reads as one vendor's marketing |
| **Readers get it** | Free, in exchange for their contact details | By buying it |
| **What it does for us** | Leads, and a strong asset for Red Hat to share | Reputation, reach beyond our own audience, and a lasting reference |
| **Time** | Months | A year or more |
| **Fits the series rules** | Yes, as they are | Only with a different editorial stance: the pattern first, the product as its worked example |

**Recommendation:** do both, in this order. The e-book first, built only
from tested chapters, because it fits the co-marketing goals as they stand
and can launch in 2027. Then propose the trade book, using the e-book and
the series as proof that there's an audience. The spine is written so that
the e-book is the first two parts of the full book.

## Who to approach

| Option | What it is | Fit | Role in the plan |
|---|---|---|---|
| **Red Hat Developer e-books** | Red Hat's free library for developers who sign in. It holds Kubernetes and OpenShift titles such as *Kubernetes Patterns*, *Kubernetes Operators* and *GitOps Cookbook* | The strongest fit for the e-book: Red Hat's audience, Red Hat's channel, and our co-author is from Red Hat | **First.** Ask Raffaele whether a partner-written e-book can be listed, how, and with what lead time. Not yet known |
| **O'Reilly, sponsored content** | A sponsor picks a book, report or early-release title and gives it away gated, for leads | Good for the e-book if a sponsor, such as Red Hat, pays for an O'Reilly report. From memory, several titles in Red Hat's library are O'Reilly books Red Hat gives away; check this | **Second,** for the e-book, if Red Hat wants an O'Reilly-branded edition |
| **Manning** | A trade publisher. Its early-access program publishes chapters as they're written, and it runs sponsored free editions built from existing Manning books | The best fit for the trade book. Chapter by chapter matches how we write, and it already publishes platform engineering books on Kubernetes, which shows there's a market, and competition | **First** for the trade book |
| **O'Reilly, trade book** | Proposals by email, reviewed by several editors | The strongest brand for this audience, and many Red Hat engineers have written for it | **Second** for the trade book, or first if Raffaele has an O'Reilly editor to introduce us to |
| **Packt** | Accepts most serious proposals, and publishes fast | Faster and easier to get into, with less editorial support and a weaker brand | Fallback only |
| **Pragmatic Bookshelf** | Selective, aimed at developers | Infrastructure and platforms are less its focus | Not a first choice |
| **Self-publishing** (Leanpub, or our own site) | Publish in progress, with full control | Full control and our own lead capture; the least reach and credibility | The fallback for the e-book if Red Hat's process doesn't fit the dates |

## When

Dates are targets, set around two events where our readers are: KubeCon +
CloudNativeCon Europe, in Barcelona, 15 to 18 March 2027, and Red Hat
Summit, in Boston, in late May 2027.

```mermaid
gantt
    title The e-book first, then the trade book
    dateFormat YYYY-MM-DD
    section Agree
    Content system, spine, this plan             :a1, 2026-12-09, 2026-12-23
    Rights and Red Hat e-book questions answered :a2, 2026-12-09, 2027-01-15
    section E-book
    Harvest blocks from posts 1 to 6             :e1, 2027-01-04, 2027-01-31
    Write chapters 1 to 3                        :e2, 2027-01-11, 2027-02-28
    Chapters 4 to 6, from posts 1 to 6           :e3, 2027-02-01, 2027-03-31
    Preview at KubeCon Europe                    :milestone, 2027-03-15, 0d
    Review, then content freeze                  :e4, 2027-04-01, 2027-04-23
    Layout and final file                        :e5, 2027-04-26, 2027-05-14
    Launch at Red Hat Summit                     :milestone, 2027-05-24, 0d
    section Trade book
    Proposal to Manning, then O'Reilly           :t1, 2027-06-01, 2027-07-31
    Early access, a chapter as each topic is done :t2, 2027-10-01, 2028-06-30
```

| When | What | Who |
|---|---|---|
| **December 2026** | Agree the content system, the spine and this plan. Ask Raffaele the open questions below | The three authors |
| **January 2027** | Harvest blocks from posts 1 to 6. Start chapters 1 to 3, which are new writing | Rasheed, Ayesha |
| **February to March** | Chapters 4 to 6, rewritten from posts 1 to 6 as chapters | Rasheed, Ayesha |
| **KubeCon Europe, 15 to 18 March** | Chapters 1 and 2 as a free preview, to test the title and collect sign-ups | Stakater |
| **April** | Review by all three authors and a technical reviewer, then content freeze | All |
| **Early May** | Layout and the final file | Stakater, or the publisher |
| **Red Hat Summit, late May** | Launch, through Red Hat Developer if it's listed there, and on stakater.com | All |
| **June to July** | The trade book proposal, with the e-book's numbers | Rasheed |
| **From autumn 2027** | If accepted, chapters released as each topic is done and validated | All |

**The e-book holds only tested chapters.** Chapters 4 to 6 are tested today.
Chapter 7, Grafana, goes in only if its tutorial is validated by April.

**The Summit call for proposals closed on 30 November 2026**, so a Summit
talk isn't part of this plan. The e-book can still launch there through Red
Hat's and Stakater's channels.

## Questions for Raffaele, before anything else

Question 3 is answered. Questions 1 and 2 are still open.

1. **Rights.** The posts are published on Red Hat Developer first. What are
   the terms for articles contributed there, and can we reuse them in a book,
   ours or a publisher's? We couldn't find the terms publicly. Red Hat's
   community sites such as Opensource.com use CC BY-SA 4.0, but that may not
   apply to Red Hat Developer.
2. **The e-book.** Can a partner-written, co-authored e-book be listed in
   Red Hat Developer's e-book library? What's the process, who decides, and
   how long does it take?
3. **Authorship: decided.** Raffaele agreed on 2026-12-10 to write the book
   as a co-author. What's still open is whether Red Hat needs to approve a
   book by one of its employees, and what that means for royalties and
   rights. We don't know Red Hat's policy; Raffaele can find out.

## What a publisher will ask for

The proposal kit, mostly already in this repository:

| Item | Where it comes from |
|---|---|
| Title, thesis and the reader | [spine.md](spine.md) |
| Why now | Platform engineering and multi-tenancy on OpenShift; the series |
| Table of contents, with a paragraph per chapter | [spine.md](spine.md) |
| A sample chapter | Chapter 1, written for the e-book |
| The authors, and why us | Stakater's customers; Red Hat co-authorship; the series |
| The audience we already reach | The series' numbers on Red Hat Developer; LinkedIn; the e-book's downloads |
| Competing and related books, and how ours differs | To research: Manning's and O'Reilly's platform engineering and Kubernetes titles |
| Length and schedule | About 250 pages, a chapter as each topic is validated |

## Risks

| Risk | What we do |
|---|---|
| The rights don't allow reuse | Write chapters fresh from blocks, which are ours, not from the published post text |
| Red Hat's e-book process is slower than May | Publish the e-book ourselves on time, and add the Red Hat listing when it's ready |
| A trade publisher wants the product less central | Decide before the proposal: the pattern first, the product as the worked example throughout |
| Versions change and chapters go stale | Commands live in the labs in this repository, not in the book |
| Writing time, alongside the series | The e-book is six chapters, three of them built from posts that already exist |

## Sources

Checked 2026-12-09.

- [Red Hat Developer e-books](https://developers.redhat.com/e-books): the
  library, and titles such as *Kubernetes Patterns* and *Kubernetes
  Operators*
- [O'Reilly content marketing solutions](https://oreilly.com/content-marketing-solutions.html)
  and [available products](https://oreilly.com/content-marketing/available-products.html):
  sponsored books and reports, gated for leads
- [O'Reilly book submissions](https://submission-guides.oreilly.com/book-submissions/)
  and [Work with us](https://oreilly.com/work-with-us.html): how to propose
  a book
- [Manning Early Access Program](https://manning.com/meap-program),
  [partnering with Manning](https://www.manning.com/corporate-sales) and
  [content marketing partnerships](https://www.manning.com/content-marketing):
  early access, and sponsored editions
- [Manning: Effective Platform Engineering, sponsored edition](https://www.manning.com/books/effective-platform-engineering-sp):
  an example of a sponsored platform engineering title
- [Packt authors](https://authors.packtpub.com/): how to apply
- [Pragmatic Bookshelf: writing a proposal](https://medium.com/pragmatic-programmers/writing-a-proposal-for-a-programming-book-11f974766687)
- [Leanpub for technical authors](https://leanpub.com/authors/technical):
  publishing in progress
- [Opensource.com terms](https://opensource.com/legal): Red Hat's
  community content under CC BY-SA 4.0, for comparison only
- [Red Hat Summit 2027](https://www.redhat.com/en/blog/save-date-red-hat-summit-2027-coming-boston):
  Boston, late May 2027. Sources disagree on 24 or 25 May as the first
  day; confirm before booking anything
- [KubeCon + CloudNativeCon Europe 2027](https://events.linuxfoundation.org/kubecon-cloudnativecon-europe/):
  Barcelona, 15 to 18 March 2027
