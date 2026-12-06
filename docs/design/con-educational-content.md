# Educational Content Design

**Project:** Well Live
**Team:** Team 07
**Area:** CON
**Status:** As-built record, drafted after the code from the code on branch `will3`. Not yet reviewed or approved. The built slice departs from its use cases in several places; each one is listed under "Open questions & risks" for a team or client decision, not settled here.

> **Realizes:** `UC-CON-browse-feed`, `UC-CON-read-content`
>
> **Depends on:** `BR-account-required`, `BR-content-review`,
> `BR-five-pillars`, `BR-non-diagnostic`, `BR-no-clinical-services`,
> `BR-ad-free`, and `SEC-protected-data`.
>
> **See:** [Use cases](../requirements/use-cases.md),
> [Business rules](../requirements/business-rules.md),
> [Specification](../requirements/software-requirements-specification.md),
> [Architecture](architectural-design.md), and the
> [ACC design](acc.md) for the saved assessment this area reads.
>
> **Designed against:** `45a8401`, the head of `main` when this record was
> drafted. This document describes code that already exists; it was not
> written before the code as the [template](design-of-record.md) intends.

---

## Overview

The CON slice that exists is a demo article library inside the Frontend
Client only. Four resource overviews are bundled into the client as a static
catalogue; there is no Educational Content backend component, no content
table, and no published or draft state. The library appears on the member
dashboard after the member's assessment is restored, and it orders the
catalogue using the saved answers that the ACC area returns from
`GET /api/assessment` ([ACC API contract](acc.md#api-contract)). Each overview
links to its original source at an external content host.

The [architecture-of-record](architectural-design.md#52-use-case-areas-and-components)
gives CON a dependency on the Relational Database, Object/Media Storage and
External Content Hosts. As built, it depends only on the ACC area (for saved
answers) and on External Content Hosts (for source links). That is the state
of a demo, not a proposed architecture change; see "Changes to the
architecture-of-record".

## Components & classes

```mermaid
classDiagram
    direction LR
    class Home {
        <<existing, frontend page>>
        +restoreMember()
        +navigateDashboard(view)
    }
    class MemberSidebar {
        <<existing>>
        +onNavigate(view)
    }
    class ArticleLibrary {
        <<existing>>
        +render(answers)
    }
    class articles {
        <<existing, data module>>
        +ARTICLES
        +getArticleFeed(answers)
    }
    class api {
        <<reused, ACC>>
        +getSavedAssessment()
    }
    Home --> api
    Home --> MemberSidebar
    Home --> ArticleLibrary
    ArticleLibrary --> articles
```

| Path | Status | Responsibility |
|---|---|---|
| `frontend-ionic/src/data/articles.ts` | Existing | The demo catalogue (`ARTICLES`, four MedlinePlus overviews), the concern-to-article mapping, and `getArticleFeed`, which orders the catalogue |
| `frontend-ionic/src/components/ArticleLibrary.tsx` | Existing | Card list, "For you" / "All articles" toggle, the overview reader, the external-source link and the disclaimers |
| `frontend-ionic/src/pages/Home.tsx` | Existing | Mounts the dashboard and passes the saved answers to `ArticleLibrary` |
| `frontend-ionic/src/components/MemberSidebar.tsx` | Existing | Dashboard navigation; "Articles" is the default view |
| `frontend-ionic/src/api.ts` (`getSavedAssessment`) | Reused from ACC | Reads the signed-in member's saved answers |

## Sequence

Step and extension numbers refer to the use cases as written. A step marked
**not built** has no code.

### UC-CON-browse-feed

```mermaid
sequenceDiagram
    actor M as Member
    participant UI as Frontend Client (Home, ArticleLibrary)
    participant API as Backend API
    M->>UI: Sign in or reload the page (trigger)
    UI->>API: GET /api/assessment (restore saved answers)
    alt 204, no saved assessment
        API-->>UI: No content
        UI-->>M: Questionnaire, not the feed (departs from step 1; see open questions)
    else 200, saved assessment
        API-->>UI: Saved answers
        UI-->>M: Dashboard with "Articles" selected (step 1)
        UI->>UI: getArticleFeed(saved answers) (step 2, ordering departs from "Feed ordering")
        UI-->>M: Cards: topic, title, related label, summary, source name (step 3, partial)
        opt Member chooses "All articles" (closest to 2c)
            UI-->>M: Catalogue order, no related labels
        end
        M->>UI: Read overview (step 6)
        Note over UI: UC-CON-read-content begins
    else Restore fails
        API-->>UI: Error
        UI-->>M: Retry option; saved assessment unchanged
    end
```

Steps 4 and 5 (paging) are **not built**: the whole four-item catalogue is
shown at once. Extensions 2a (empty feed), 2b (content store unavailable) and
5a (end of feed) are **not built**, because there is no content store and the
catalogue is never empty. Extension 1a waits on `FEAT-subscriptions`.

### UC-CON-read-content

```mermaid
sequenceDiagram
    actor M as Member
    participant UI as ArticleLibrary
    participant EXT as External content host
    M->>UI: Read overview on a card (step 1)
    UI->>UI: Take the item from the bundled catalogue (step 2)
    UI-->>M: Topic, title, source name, summary, sections, disclaimer (step 3, partial)
    alt Member opens the source (4a)
        UI-->>M: "You are leaving Well Live. The source opens in a new tab."
        M->>EXT: Open original resource (new tab, no referrer)
    else Member goes back (step 4)
        M->>UI: Back to articles
        UI-->>M: Article list, focus returned to the card they opened
    end
```

Step 3 does not show the last-reviewed date or the content format, and the
source is a single name and link rather than a source list. Extensions 2a
(item unpublished) and 3a (external media unreachable) do not arise with a
bundled, text-only catalogue. Extension 4b (report content) is **not built**;
`UC-MOD-report-content` is outside the MVP.

## API contract

No endpoint is added or changed. Content is bundled into the Frontend Client.
The only call this area depends on is `GET /api/assessment`, owned by the ACC
area and listed in its [API contract](acc.md#api-contract).

## Key decisions

These are the decisions the code records in its own comments. Where the
rejected alternative or the reason is not recorded, the entry says so; the
team should supply it during review rather than accept a guess.

**Match topics only on an explicit Concern for four named questionnaire
items.** `sleep_problems`, `diet_and_nutrition`, `exercise_and_activity` and
`worry_fear_or_anxiety` each map to one article. Rejected (per the code
comment): inferring topics from demographics, combinations of symptoms or
free text, because that would be inference about the member, which the
"Feed ordering" note in `UC-CON-browse-feed` and `BR-non-diagnostic` rule out.
Skipped answers never count as a concern.

**Order related items first, then the rest, each in catalogue order.**
Rejected: any scoring or ranking, so the same answers always produce the same
order. Whether to order at all in the MVP is an open question (below).

**Show original overviews that link to the source, not copies of external
articles.** The code comment records the choice. The rejected alternative and
reason are not recorded.

**Open sources in a new tab with no referrer.** The link uses
`rel="noopener noreferrer"` and `referrerPolicy="no-referrer"`, so the
external host receives no Well Live page address. This follows the
architecture's rule that external hosts get no member identifiers
([§8.1 Sensitive data](architectural-design.md#81-security)).

**Bundle a static demo catalogue in the client.** Rejected: a content store
with a published state, which the use cases assume. The reason is not
recorded in code or documents.

## Data model

No change. The catalogue is a source file in the Frontend Client and nothing
is stored per member by this area. A content store with a published state
(`UC-CON-browse-feed` Associated Information) does not exist yet.

## Reuse & cross-cutting

- ACC's saved-assessment read (`GET /api/assessment`), through
  `api.getSavedAssessment`, rather than a separate content-preference call.
- [Architecture §8.1](architectural-design.md#81-security), Sensitive data:
  external content hosts receive no member identifiers.
- [Architecture §8.2](architectural-design.md#82-other-concepts), Validation
  and authorization: the saved answers are read only through the member's
  own session.
- The Content Safety cross-cutting component in
  [§5.2](architectural-design.md#52-use-case-areas-and-components) is still
  provisional. The education-not-diagnosis disclaimers are hard-coded in
  `ArticleLibrary`.

## Tests

"Exists" names the test that covers the row. "None" means no test covers the
flow yet. Frontend tests are in `frontend-ionic/src`.

| Use case, flow | Level | Asserts | Exists |
|---|---|---|---|
| UC-CON-browse-feed main | Unit (frontend) | A saved Concern for sleep ranks the sleep overview first | `data/articles.test.ts`: "an explicit sleep concern ranks the sleep resource first" |
| UC-CON-browse-feed main | Unit (frontend) | Several matches each appear once and every resource stays browsable | `data/articles.test.ts`: "multiple matches appear once each and all resources remain browsable" |
| UC-CON-browse-feed, no inference | Unit (frontend) | Empty, demographic, unknown and free-text answers do not select a topic | `data/articles.test.ts`: "empty, demographic, unknown, and free-text answers do not infer topics" |
| UC-CON-browse-feed 2c (closest) | Unit (frontend) | Skipped assessments show general resources and no diagnostic claim | `components/ArticleLibrary.test.tsx`: "skipped assessments show general resources instead of a diagnostic claim" |
| UC-CON-browse-feed 2c (closest) | Unit (frontend) | "All articles" removes the related labels and hides nothing | `components/ArticleLibrary.test.tsx`: "all-articles view removes personalization labels without hiding resources" |
| UC-CON-browse-feed, sign-in path | Unit (frontend) | A reload restores saved answers straight to the article home | `pages/Home.test.tsx`: "refresh restores saved answers and name directly to the article home" |
| UC-CON-browse-feed, catalogue integrity | Unit (frontend) | Catalogue IDs are unique and sources use HTTPS | `data/articles.test.ts`: "catalogue IDs are unique and sources use clean HTTPS links" |
| UC-CON-browse-feed 4–5, 2a, 2b, 5a | — | Not built | None |
| UC-CON-read-content main, 4a and step 4 | Unit (frontend) | An overview opens; the source link has the source address, `noopener noreferrer` and the leaving notice; Back returns to the list | `components/ArticleLibrary.test.tsx`: "opens a scrollable overview and returns to the article list" |
| UC-CON-read-content 2a, 3a, 4b | — | Not built | None |

## Changes to the architecture-of-record

None. The built slice uses fewer dependencies than
[§5.2](architectural-design.md#52-use-case-areas-and-components) lists for
CON, because it is a demo. If the team decides the client-bundled catalogue
is the MVP design rather than a placeholder, §5.2 must be changed in the same
pull request as that decision.

## Open questions & risks

Questions for the client also belong in
[`OPEN-ISSUES.md`](../requirements/OPEN-ISSUES.md), added by a team member.

| Question or risk | Owner | Effect |
|---|---|---|
| The feed is ordered by assessment answers. Vision and scope §4.3 and the "Feed ordering" note in `UC-CON-browse-feed` put personalization after the MVP, and `UC-CON-opt-out-personalization` is not built | Team and Sarah | Either the use case and scope change, or the ordering is removed for the MVP |
| Whether health answers may drive personalization at all (open issue in `UC-ACC-complete-assessment`); `worry_fear_or_anxiety` is one of the four mapped items | Sarah | The mapping must not ship with real member data until this is answered |
| The catalogue is not reviewed; the library says "awaiting team review" (`BR-content-review`) | Team and Sarah | No article may be presented as reviewed content until a review step exists |
| The topics (Sleep, Nutrition, Activity, Emotional wellbeing) do not match the five pillars named in `BR-five-pillars` (nutrition, fitness, financial health, mental health, spiritual health) | Team and Sarah | Topic list and mapping may need to change |
| The feed is reachable only after a completed assessment; `UC-ACC-create-account` step 8 and `UC-ACC-complete-assessment` extension 3a expect a member who skips to see the general feed | Team | A skip path is missing in the frontend |
| Cards lack the content format and published date; the reader lacks the last-reviewed date and a source list (`UC-CON-browse-feed` "Card display", `UC-CON-read-content` Associated Information) | Team | Required fields are missing |
| Cards are labelled as a demo library rather than visibly marked as official educational content (`UC-CON-browse-feed` step 3) | Team | Marking needs a decision once content is reviewed |
| "Article" and "resource" are used in the interface; the glossary term is **Educational Content** | Team | Naming should follow the glossary or the glossary should gain the term |
| The disclaimer wording is not approved (open issue in `UC-CON-read-content`) | Sarah | Wording may change |

---

## Working this document with your agent

_[Delegate: drafting the diagrams from your sketch and the use case; listing the existing files a class should extend; filling the contract rows' request and response fields; proposing the test row for each extension; drafting the rejected alternative for a decision you have already made; checking that every identifier this document cites exists in the document that owns it._

_Keep human: which side of the "would a wrong guess break something" line each detail falls on; every key decision; and the approval, which is a teammate's review of the pull request, not the drafter's own reading._

_**The specific failure to watch for: scope that nobody asked for.** An agent drafting a design adds what designs it has read usually have: an admin override, a retry queue, a status field, a notification "while we are here". Each looks reasonable and none is in your use case, and once it is in the design the agent will build it, test it, and you will maintain it. Read the sequence labels: every interaction should name the use case step it implements. An interaction with no step is either a missing requirement, which goes to your specification and your client, or scope creep, which comes out.]_

---

## The questions test (before you open the pull request)

_[Start a **fresh** agent session in plan mode, so it carries nothing from the session that drafted this document. Give it only the use case, the business rules it cites, your architecture-of-record's section 8, and this document, and ask:_

> _List every point you would still have to guess to implement `<UC-ID>`. For each, say what you would guess and whether a wrong guess could violate a requirement. Do not write code._

_For each item on its list, either fix this document or keep the guess and write one line saying why a wrong guess breaks no requirement. Paste the list, with your answer to each item, into the pull request description under How it was verified, inside a collapsed `<details><summary>Questions test</summary> … </details>` block so the description stays short. The design is ready when nothing on the list could break a requirement.]_

<details>
<summary>Questions test</summary>

Pending: run in a fresh session for `UC-CON-browse-feed` and `UC-CON-read-content` before requesting approval.

</details>
