# Account and Profile Design

**Project:** Well Live  
**Team:** Team 07  
**Area:** ACC  
**Status:** Draft for teammate review; a proving-slice implementation exists, but approval blockers remain. The sections for `UC-ACC-create-account`, `UC-ACC-sign-in` and `UC-ACC-update-assessment` were added on 2026-12-05 as an as-built record, drafted from existing code rather than before it, and have not been reviewed.

> **Realizes:** `UC-ACC-complete-assessment`, `UC-ACC-create-account`,
> `UC-ACC-sign-in`, `UC-ACC-update-assessment`
>
> **Depends on:** `BR-account-required`,
> `BR-no-mandatory-health-disclosure`,
> `BR-health-data-protection`, `BR-non-diagnostic`,
> `BR-not-medical-device`, `BR-five-pillars`, and
> `SEC-protected-data`.
>
> **See:** [Use cases](../requirements/use-cases.md),
> [Business rules](../requirements/business-rules.md),
> [Specification](../requirements/software-requirements-specification.md),
> [Architecture](architectural-design.md), and
> [Sarah's questionnaire](../health%20assessment.docx).
>
> **Designed against:** `a2f44e9`, the main revision reported by
> the owner when creating `design-health-assessment`. The current
> implementation is in [`backend/`](../../backend/); reconcile this
> design and the requirements against that code before approval.
> The sections added for create-account, sign-in and update-assessment
> describe the code at `45a8401` on branch `will3`. The skip behavior
> (`UC-ACC-complete-assessment` extension 3a) and the unanswered-item default
> were added on 2026-12-24.

## Overview

The ACC proving slice is implemented as a Java 21 / Spring Boot API in
[`backend/`](../../backend/). Spring Security supplies the authenticated
member session; the API serves the fixed questionnaire, validates pending
sections without persistence, then atomically stores one encrypted,
normalized submission per member. Sarah's questionnaire supplies the
section headings and item wording. The response semantics, collection
policy and exact disclosure text still require review against the cited
use case before the design is approved.

The same API creates accounts and signs members in with an HTTP-only session
cookie and a CSRF token, and lets a member read and replace their saved
assessment. The Ionic client in [`frontend-ionic/`](../../frontend-ionic/)
provides the sign-in and account screens, the questionnaire, the saved
assessment view and the edit flow. Skipping the whole assessment records only
the time of the skip on the member; leaving stays on the frontend. Neither
creates an assessment row. The area does not implement display identity,
account deletion, personalization settings or questionnaire administration.

## Components & classes

The backend and frontend paths below are implemented.

```mermaid
classDiagram
    class Home {
        <<frontend page>>
        +handleAuthentication()
        +restoreMember()
        +submit()
        +handleSkip()
    }
    class AuthPanel {
        <<frontend>>
        +onSubmit(values)
    }
    class SavedAssessmentView {
        <<frontend>>
        +onEdit()
    }
    class AuthController {
        +csrf()
        +register()
        +login()
        +currentMember()
        +logout()
    }
    class AuthService {
        +register()
        +currentMember()
    }
    class MemberUserDetailsService {
        +loadUserByUsername()
    }
    class MemberRepository {
        +findByEmailIgnoreCase()
        +findByIdForUpdate()
    }
    class AssessmentController {
        +saved()
        +update()
        +form()
        +validateSection()
        +complete()
        +skip()
    }
    class AssessmentService {
        +findCompleted()
        +update()
        +validateSection()
        +complete()
        +skip()
    }
    class AssessmentRepository {
        +findByMemberId()
        +saveAndFlush()
    }
    class AssessmentDefinition {
        +version()
        +sections()
    }
    Home --> AuthPanel
    Home --> SavedAssessmentView
    Home --> AuthController
    Home --> AssessmentController
    AuthController --> AuthService
    AuthController --> MemberUserDetailsService
    AuthService --> MemberRepository
    MemberUserDetailsService --> MemberRepository
    AssessmentController --> AssessmentService
    AssessmentService --> AssessmentDefinition
    AssessmentService --> AssessmentRepository
    AssessmentService --> MemberRepository
```

| Path | Status | Responsibility |
|---|---|---|
| `backend/src/main/java/com/welllive/backend/assessment/AssessmentController.java` | Implemented | Form, section-validation, completion and skip routes |
| `backend/src/main/java/com/welllive/backend/assessment/AssessmentService.java` | Implemented | Validation, normalization, member ownership, retry reconciliation and atomic completion |
| `backend/src/main/java/com/welllive/backend/repository/AssessmentRepository.java` | Implemented | Assessment persistence; one row per member is enforced by the database |
| `backend/src/main/java/com/welllive/backend/assessment/AssessmentDefinition.java` | Implemented | Fixed version 1 questionnaire and stable question IDs |
| `backend/src/main/java/com/welllive/backend/auth/` | Implemented | Member registration, session authentication and current-member identity |
| `backend/src/main/java/com/welllive/backend/security/AssessmentAnswerProtector.java` | Implemented | AES-GCM answer encryption using a key configured outside the database |
| `backend/src/main/java/com/welllive/backend/config/SecurityConfig.java` | Implemented | Public routes, CSRF cookie, CORS, BCrypt, session-ID rotation and the `401`/`403` error bodies |
| `backend/src/main/java/com/welllive/backend/error/ApiExceptionHandler.java` | Implemented | Safe error responses, including `503` for database and sign-in service failures |
| `frontend-ionic/src/pages/Home.tsx` | Implemented | Sign-in and registration handling, restoring the member, the questionnaire, review, submit, skip, edit and the dashboard |
| `frontend-ionic/src/components/AuthPanel.tsx` | Implemented | Sign-in and create-account form |
| `frontend-ionic/src/components/SavedAssessmentView.tsx` | Implemented | Read-only view of saved answers with "Edit answers" |
| `frontend-ionic/src/components/MemberSidebar.tsx` | Implemented | Dashboard navigation and sign-out |
| `frontend-ionic/src/memberHome.ts` | Implemented | Chooses the saved assessment or a fresh questionnaire after sign-in |
| `frontend-ionic/src/api.ts` | Implemented | API client: CSRF header, session cookie, and every call above |

## Sequence

### UC-ACC-complete-assessment

Step and extension references use the existing use case. Reconcile
their descriptions in the requirements changes before merging.

```mermaid
sequenceDiagram
    actor M as Member
    participant UI as Assessment UI
    participant API as Backend API
    participant DB as Database

    M->>UI: Begin assessment (1)
    UI->>API: Load questionnaire (2–3)
    API-->>UI: Definition and explanation (2–3)

    alt Skip whole assessment (3a)
        M->>UI: Skip assessment, from any section or the review
        UI->>API: POST /api/assessment/skip (no answers sent)
        API->>DB: Record the skip time on the member
        API-->>UI: 204
        UI-->>M: General feed and assessment available later
    else Continue assessment
        loop Each section (4–6)
            M->>UI: Answer or skip items (4)
            opt Associated concern selected (revised 4a)
                UI-->>M: Optional follow-up prompt
            end
            UI->>API: Validate section without saving (5)
            alt Invalid input (revised 5a)
                API-->>UI: Safe validation error
                UI-->>M: Correct input and continue
            else Valid
                API-->>UI: Valid
            end
        end

        alt Leave before confirmation (4b)
            UI->>UI: Discard pending answers
        else Review
            UI-->>M: Summary with skipped items (7)
            opt Edit answers (7a)
                M->>UI: Return to section and revise
                UI-->>M: Updated summary
            end
            M->>UI: Confirm (8)
            UI->>API: Submit answers and submission ID (9)
            API->>DB: Save protected assessment atomically (9)
            alt Confirmed database failure (9a)
                DB-->>API: Rollback
                API-->>UI: Safe failure
                UI-->>M: Retain answers and offer retry or exit
            else Saved
                DB-->>API: Committed
                API-->>UI: Completion timestamp
                UI-->>M: General feed with a saved message (9–10)
            end
        end
    end
```

After a skip, the assessment stays available from the sidebar ("Health
assessment") and the profile ("Take the assessment"). Answers entered before
the skip stay in page memory, so the member resumes where they stopped; a
reload or sign-out discards them. If the skip cannot be recorded, the member
stays on the assessment with their answers and sees the error. Skipping is not
offered while editing a saved assessment.

If the save response is lost, the member can retry using the same
submission ID. This recovery behavior must be added to the use case.

### UC-ACC-create-account

As-built. A step marked **not built** has no code.

```mermaid
sequenceDiagram
    actor V as Visitor
    participant UI as Frontend (Home, AuthPanel)
    participant API as Backend API
    participant DB as Database

    V->>UI: Create an account (1)
    UI-->>V: First name, last name, email, password, age-eligibility and terms/disclaimer checkboxes (2)
    alt Visitor switches to sign-in (3b)
        UI->>UI: Discard entered values; nothing sent
    else Visitor submits (3)
        alt Age eligibility or terms not confirmed (3a)
            UI-->>V: Explains both are required; nothing sent
        else
            UI->>API: GET /api/auth/csrf
            UI->>API: POST /api/auth/register
            API->>API: Validate fields (4)
            alt Invalid fields (4a)
                API-->>UI: 422 VALIDATION_FAILED with field errors
                UI-->>V: Errors shown; entered fields kept
            else Email already registered (5a)
                API->>DB: Check email, ignoring case (5)
                API-->>UI: 409 ACCOUNT_UNAVAILABLE, generic message
                UI-->>V: Error; "Sign in instead" stays available
            else Database unavailable (6a)
                API-->>UI: 503 SERVICE_UNAVAILABLE; no account kept
            else Created (6)
                API->>DB: Insert member with BCrypt hash and confirmation timestamps
                API->>API: Authenticate, rotate session ID, store session
                API-->>UI: 201 member ID, email, names
                UI->>API: GET /api/assessment
                API-->>UI: 204, no assessment
                UI->>API: GET /api/assessment/form
                UI-->>V: Questionnaire begins, with "Skip assessment" available (7–8)
            end
        end
    end
```

Step 7 has no separate offer screen: the questionnaire opens directly and
carries a "Skip assessment" button, which leads to the feed (step 8). POST-2 (default display
identity) is **not built**; `UC-ACC-set-display-identity` does not exist yet.
Extension \*a waits on `FEAT-subscriptions`.

### UC-ACC-sign-in

```mermaid
sequenceDiagram
    actor M as Member
    participant UI as Frontend (Home, AuthPanel)
    participant API as Backend API
    participant DB as Database

    M->>UI: Sign in (1)
    UI-->>M: Email and password (2)
    M->>UI: Submit (3)
    UI->>API: GET /api/auth/csrf
    UI->>API: POST /api/auth/login
    API->>DB: Find member by email, ignoring case; check BCrypt hash (4)
    alt No match (4a)
        API-->>UI: 401 INVALID_CREDENTIALS, "Email or password is incorrect."
        UI-->>M: Generic error; back to step 2
    else Authentication service failure (4d)
        API-->>UI: 503 SIGN_IN_UNAVAILABLE
    else Verified
        API->>API: Rotate session ID, store session (5)
        API-->>UI: 200 member ID, email, names
        UI->>API: GET /api/assessment
        alt 200, saved assessment
            UI-->>M: Dashboard with the article library (5)
        else 204, none saved, but the member skipped before
            UI-->>M: Dashboard with the general feed (5)
        else 204, none saved and never skipped
            UI-->>M: Questionnaire, with "Skip assessment" available
        else Error
            UI-->>M: Retry option; saved answers unchanged
        end
    end
```

Extensions 4b (throttling or lockout), 4c (pending deletion) and 2a (password
reset) are **not built**. Three interactions have no use case step: restoring
the session on page load (`GET /api/auth/me`), signing out
(`POST /api/auth/logout`), and the read-only profile view on the dashboard.
They are listed under "Open questions & risks".

### UC-ACC-update-assessment

```mermaid
sequenceDiagram
    actor M as Member
    participant UI as Frontend (Home, SavedAssessmentView)
    participant API as Backend API
    participant DB as Database

    M->>UI: Health assessment, or View my assessment (1)
    UI->>API: GET /api/assessment
    API->>DB: Read and decrypt the member's assessment
    API-->>UI: 200 answers, follow-ups, completedAt, updatedAt, revision
    UI-->>M: Saved answers by section (2)
    M->>UI: Edit answers; change, add or clear, section by section (3)
    loop Each section
        UI->>API: POST /api/assessment/section-validations (4)
        API-->>UI: Valid, or 422 with field errors (4a)
    end
    alt Member cancels (3b)
        UI->>UI: Restore the saved snapshot; nothing sent
    else Member reviews and saves
        opt Every answer cleared (3a)
            UI-->>M: Confirmation checkbox required before saving (3a1)
        end
        UI->>API: PUT /api/assessment (form version, update ID, expected revision, answers, confirmClearAll) (3)
        API->>DB: Lock member row; read assessment
        alt Revision changed in another session
            API-->>UI: 409 ASSESSMENT_CHANGED
        else Clearing all without confirmation
            API-->>UI: 422 CLEAR_CONFIRMATION_REQUIRED
        else Same update ID, same answers (retry)
            API-->>UI: 200 the already-saved result
        else Same update ID, different answers
            API-->>UI: 409 UPDATE_ID_REUSED
        else Save
            API->>API: Validate and normalize (4)
            API->>DB: Replace the encrypted answers; revision + 1; updatedAt (5)
            API-->>UI: 200 saved assessment
            UI-->>M: "Your assessment changes were saved." (5)
        end
    end
    opt Saving fails (5a)
        UI-->>M: Error; edits kept on screen for retry
    end
```

On extension 3a2 the stored answer document is replaced by one in which every
item is Skipped. The previous values are no longer stored, but the assessment
row, its completion time and its revision remain. The use case says the
answers are deleted; whether this counts is listed under "Open questions &
risks".

## API contract

The authenticated member comes from the session, never from a
client-supplied owner field. All assessment operations require authenticated,
authorized access. The unauthenticated `GET /api/auth/csrf` endpoint only
initializes the browser CSRF cookie/header needed for account creation and
sign-in; it does not read or write member data. Errors follow architecture
section 8.2.

| Endpoint | Caller | Request | Success | Errors |
|---|---|---|---|---|
| `GET /api/assessment/form` | Signed-in member | None | `200`: version and sections with stable item IDs, wording, input metadata and follow-up associations | `401` unauthenticated; `403` unauthorized; `503` dependency unavailable |
| `POST /api/assessment/section-validations` | Signed-in member | Form version, section ID and pending answers | `200`: valid; nothing persisted | `400` malformed request; `401`; `403`; `409 FORM_CHANGED`; `422 VALIDATION_FAILED` |
| `POST /api/assessment` | Signed-in member completing their own assessment | Form version, submission ID and confirmed answers | `201`: original completion timestamp, including a successful retry of the same submission | `400`; `401`; `403`; `409 ASSESSMENT_EXISTS`; `409 SUBMISSION_ID_REUSED`; `409 FORM_CHANGED`; `422`; `503` confirmed save failure |
| `POST /api/assessment/skip` (`UC-ACC-complete-assessment` 3a) | Signed-in member, for themselves only | None | `204`: skip recorded, no answers stored. Repeating it keeps the first skip time | `401`; missing CSRF token: `403` |
| `GET /api/auth/csrf` | Anyone; reads and writes no member data | None | `200`: the CSRF header name; sets the readable `XSRF-TOKEN` cookie | None specific |
| `POST /api/auth/register` (`UC-ACC-create-account`) | A visitor | First name, last name, email, password, age-eligibility confirmation, terms and disclaimer acceptance | `201`: member ID, email, first and last name, `assessmentSkipped`; session started | 4a: `422 VALIDATION_FAILED` with field errors. 5a: `409 ACCOUNT_UNAVAILABLE`, generic message. 6a: `503 SERVICE_UNAVAILABLE`. Missing CSRF token: `403` |
| `POST /api/auth/login` (`UC-ACC-sign-in`) | A member | Email and password | `200`: member ID, email, first and last name, `assessmentSkipped`; session ID rotated | 4a: `401 INVALID_CREDENTIALS`, "Email or password is incorrect." 4d: `503 SIGN_IN_UNAVAILABLE`. Malformed body: `422` or `400`. Missing CSRF token: `403` |
| `GET /api/auth/me` (no use case step) | Signed-in member | None | `200`: member ID, email, first and last name, `assessmentSkipped` | `401 UNAUTHENTICATED` |
| `POST /api/auth/logout` (no use case step) | Signed-in member | None | `200`; session invalidated | `401`; missing CSRF token: `403` |
| `GET /api/assessment` (`UC-ACC-update-assessment` steps 1–2) | Signed-in member, for their own assessment only; the member comes from the session | None | `200`: form version, completedAt, updatedAt, revision, answers, section follow-ups, sent with `Cache-Control: no-store`. `204`: no saved assessment | `401` |
| `PUT /api/assessment` (`UC-ACC-update-assessment` steps 3–5) | Signed-in member, for their own assessment only | Form version, update ID, expected revision, answers, section follow-ups, `confirmClearAll` | `200`: the saved assessment as for `GET`, with the new revision and updatedAt | 4a: `422 VALIDATION_FAILED`. 3a without confirmation: `422 CLEAR_CONFIRMATION_REQUIRED`. Edited elsewhere since loading: `409 ASSESSMENT_CHANGED`. Same update ID with different answers: `409 UPDATE_ID_REUSED`. No saved assessment: `404 ASSESSMENT_NOT_FOUND`. Other form version: `409 FORM_CHANGED`. 5a: `503` |

When `app.assessment.enabled` is false (the default under the `prod`
profile), every `/api/assessment` route returns `503 ASSESSMENT_UNAVAILABLE`.

Unexpected server failures return a user-safe `500` response without
stack traces or answer values.

Answer fields distinguish Concern, No concern, Skipped and Others responses,
numeric values with units, optional basic text and follow-up text. The backend
serves the concern options Concern, No concern and Others, in that order;
Others requires a short text value. Skipped is not offered as an option: it is
the default for any item left unanswered. Selecting a chosen concern response
again clears it, which returns the item to Skipped. Height, weight and age remain typed numeric
fields, while profile details remain typed text. Final submission normalizes
unanswered items exactly as the confirmation summary does.

Validation rules belong in the use case's Associated Information.
The API enforces those rules on the server, including on final save.

The fixed questionnaire version is `2` (`AssessmentDefinition.VERSION`;
this design originally named version `1`). Reject any other submitted
version without saving. Retain pending answers and explain that the
form must be reloaded; do not silently discard them.

## Key decisions

**Keep pending answers in page memory until confirmation.**
Rejected: saving each section, because leaving or skipping the whole
assessment must create no assessment. Reloading or closing the page
discards pending answers. Skipping keeps them in page memory, so the member
can go back to them until a reload or sign-out.

**Save one assessment atomically.**
Rejected: independent writes for answers and completion metadata,
because failure could leave partial completion.

**Enforce one assessment per member in the database.**
Rejected: checking only before insertion, because concurrent requests
could both pass that check.

**Use a member-scoped submission ID for retry reconciliation.**
Save the submission ID with the assessment in the same transaction.
A retry with the same ID and equivalent normalized answers returns
the original success and timestamp. A different payload with that ID
returns `409 SUBMISSION_ID_REUSED`. A different ID after completion
returns `409 ASSESSMENT_EXISTS`.

Rejected: treating every retry as a new submission, because a lost
response could cause a successful save to appear to have failed.
Compare against the protected stored answers after authorized
decryption; do not store a plaintext copy for comparison.

**Use a fixed, backend-owned questionnaire definition for this release.**
The frontend renders the definition returned by `GET /api/assessment/form`.
Changing questions or options requires a backend code change and redeploy;
it does not require a separate frontend question-list change. Rejected:
database-managed editing, an editor or administration workflow, because
those capabilities are outside this use case. Stable IDs are assigned once
and never generated dynamically from display wording.

The decisions below were added with the as-built sections. Each is taken from
the code, its comments, its tests or `backend/README.md`. Where none of those
records the reason or the rejected alternative, the entry says so for the
team to supply.

**Keep the sign-in session on the server.** Sign-in uses an HTTP-only
session cookie and a CSRF token, following `KD-backend-stack`. The session ID
is changed when the member signs in or registers, so a session ID set before
sign-in cannot be reused afterwards. Rejected: keeping the session ID from
before sign-in.

**Answer a duplicate email with a generic conflict.** Registration with a
registered email returns `409 ACCOUNT_UNAVAILABLE`, "The account could not be
created with those details.", and never says the email exists. This is an
interim answer to the open account-enumeration policy in
`UC-ACC-create-account` extension 5a. The different status code still shows
that registration failed, so it does not settle that policy.

**Cap passwords at the BCrypt input limit and set no strength policy.**
Passwords over 72 UTF-8 bytes are refused; nothing else is enforced. The use
case leaves the strength policy to the team, and `backend/README.md` says the
slice deliberately does not invent one.

**Store emails in lower case.** Registration trims the email and stores it
in lower case, and sign-in looks it up ignoring case, so one address cannot
hold two accounts. The rejected alternative is not recorded.

**Require names at registration but allow empty names in the database.**
First and last name are required and limited to 100 characters each when
registering. The columns allow nulls so that accounts created before the
names were collected can still sign in (`RestorationIntegrationTest`). The
use case does not list either field; see "Open questions & risks".

**Reject an edit made against an older copy of the assessment.** Each update
sends the revision it was loaded from. If another session saved first, the
API returns `409 ASSESSMENT_CHANGED` and the member reloads. Rejected: the
last save wins, which would silently overwrite answers saved in another
session (`AssessmentUpdateIntegrationTest`, "simultaneous edits cannot
silently overwrite each other"). Architecture §8.2, Persistence and
concurrency, currently says no version checks are prescribed; see "Changes
to the architecture-of-record".

**Use an update ID for retry reconciliation.** This follows the submission
ID decision above: a retry with the same update ID and the same answers
returns the saved result, and the same ID with different answers returns
`409 UPDATE_ID_REUSED`.

**Replace the encrypted answers on update and keep no history.** The
`UC-ACC-update-assessment` Associated Information says earlier versions are
not kept. Rejected: storing previous versions.

**Require the clear-all confirmation on the server too.** The frontend
disables saving until the member ticks the confirmation, and the API refuses
an update that removes every disclosed answer without `confirmClearAll`.
Rejected: a browser-only check, which architecture §8.2, Validation and
authorization, says is not authoritative.

**Choose the first screen from the saved assessment and the recorded skip.**
After sign-in, registration or a page reload, the frontend calls
`GET /api/assessment`: a saved assessment opens the dashboard. With none saved,
a member who skipped before also gets the dashboard, and any other member gets
the questionnaire. A failure offers a retry rather than a blank questionnaire.
The rejected alternative is not recorded.

**Record a skip on the member, not as an assessment.** The member row keeps the
time of the first skip, so the member is not asked again at every sign-in.
Rejected: keeping the skip only in the page, because a reload or new sign-in
would reopen the questionnaire. A completed assessment takes precedence over an
earlier skip.

## Data model

Add one Assessment associated with one Member:

- Unique member reference.
- Questionnaire version.
- Protected normalized answers, including section-level follow-up text.
- Member-scoped submission ID.
- Server-generated UTC completion timestamp.

Concern answers preserve Concern, No concern, Skipped and Others distinctly;
Others stores its short text in the protected answer document.
Skipped basic-information answers use an explicit absent value.
Height and weight retain the entered numeric value and selected unit.

Use a database uniqueness constraint for the member reference. The Flyway
migration is `backend/src/main/resources/db/migration/V1__create_members_and_assessments.sql`.
Answers are AES-GCM protected, with the member ID used as authenticated
additional data; the key is injected through configuration and is not stored
in the database.

No personalization setting is created or changed by this slice.
Any conflicting completion postcondition must be corrected in the
requirements PR.

The as-built account and update sections add these changes:

- **Member** (`V1__create_members_and_assessments.sql`): unique email,
  password hash, age-eligibility confirmation time, terms acceptance time,
  accepted terms version (from `TERMS_VERSION`, default `v1`) and creation
  time.
- **Member names** (`V2__add_member_names.sql`): nullable first and last
  name, required by the API for new registrations.
- **Assessment update metadata** (`V3__assessment_updates.sql`): last-updated
  time, a revision number starting at 0 and incremented on every update, and
  the last update ID. Existing rows get their completion time as their
  last-updated time.
- **Assessment skip** (`V4__member_assessment_skipped.sql`): nullable time the
  member first skipped the assessment. It holds no answers.

No display-identity or deletion state exists yet.

## Reuse & cross-cutting

Apply these named conventions from the architecture:

- Section 8.1: authentication, authorization and sensitive-data protection.
- Section 8.2: Error handling.
- Section 8.2: Time and time zones.
- Section 8.2: Validation and authorization.
- Section 8.2: Configuration and secrets.
- Section 8.2: Logging.
- Section 8.2: Testing.
- Section 8.2: Persistence and concurrency.

Verify shared code before claiming reuse. Use established encryption
and authentication facilities rather than custom cryptography.

## Tests

| Use case, flow | Level | Asserts |
|---|---|---|
| Main success | Integration and UI | Summary matches entered values; confirmation creates one protected assessment and UTC timestamp and opens the general feed |
| 3a: skip whole assessment | UI and integration | No assessment is created; the skip is remembered after a new sign-in; the member can take it later. Covered by: `RestorationIntegrationTest` "skipping is remembered after a new login and the assessment can still be taken"; `Home.test.tsx` "skipping submits no answers, opens the general home page, and keeps the draft for going back", "a member who skipped before returns to the home page and can still take the assessment", "a skip that cannot be recorded keeps the member on the assessment with their answers" and "the skip option is not offered while editing a saved assessment" |
| Revised 4a: follow-up | UI | Associated Concern reveals Sarah's prompt; text is optional |
| Revised 5a: invalid input | Unit and integration | Invalid units, numeric values or text receive safe errors without saving |
| 4b: leave | UI and integration | Pending answers are discarded and nothing is saved |
| 7a: edit summary | UI | Revised values appear in summary and final submission |
| 9a: save failure | Integration | Failure rolls back the assessment; UI retains answers for retry |
| Concern response choices | Unit and integration | Concern, No concern, Skipped and Others remain distinct; Others requires short text and is last in the form options; Skipped is not an option |
| Untouched items | UI and integration | Summary and persisted answers normalize untouched or cleared items to Skipped. UI covered by: `Home.test.tsx` "unanswered questions default to Skipped until an answer is selected, and can be cleared again" |
| All skipped | Integration | Confirmation creates a completed assessment with no disclosed answers |
| Text boundaries | Unit | Trimmed text at 500 Unicode code points passes; 501 fails; blank text becomes skipped |
| Numeric boundaries | Unit | Positive finite height/weight with at most two decimal places and valid units pass; invalid values fail; age accepts integers 0–150 |
| Family follow-up | UI and integration | One optional section text appears when any family item is Concern; absent when none is Concern |
| Unauthenticated access | Integration | Every endpoint refuses unauthenticated requests without returning or saving protected data |
| Ownership | Service integration | Member identity comes from the trusted session; another member cannot select an owner or access saved answers |
| Concurrent creation | Database integration | A per-member database lock and unique member key serialize creation; a different submission after completion receives conflict |
| Lost response and retry | Integration | Retrying the same ID and answers returns the original timestamp without another insert |
| Changed retry payload | Integration | Same ID with different normalized answers returns conflict and leaves stored answers unchanged |
| Concurrent identical retry | Database integration | Same member and submission ID submitted concurrently yields one record and successful reconciliation |
| Questionnaire version | Integration | Unsupported version returns conflict without saving or silently discarding pending UI answers |
| Protection | Integration and unit | Stored answers are encrypted, cryptographically bound to their member, and operational logs and errors omit answer values |
| Follow-up removal | UI and integration | Changing Concern to No concern or Skipped removes associated follow-up from the submitted answers |

The rows below were added with the as-built sections. Each names the existing
test that covers it, or says **No test**. Backend tests are in
`backend/src/test/java/com/welllive/backend/`; frontend tests are in
`frontend-ionic/src/`. All 21 backend and 45 frontend tests passed on
2026-12-05; after the skip changes, all 22 backend and 51 frontend tests passed
on 2026-12-24.

| Use case, flow | Level | Asserts |
|---|---|---|
| UC-ACC-create-account main | Integration and UI | Names are trimmed, stored and returned after a new sign-in. Covered by: `RestorationIntegrationTest` "name is trimmed persisted and returned after a new login"; `api.test.ts` "registration sends first and last name trimmed with the existing agreements"; `AuthPanel.test.tsx` "registration submits the current fields and existing agreements" |
| UC-ACC-create-account, CSRF | Integration | Registration without the CSRF cookie and header is refused. Covered by: `AssessmentApiIntegrationTest` "browser session bootstrap requires and accepts CSRF cookie and header" |
| UC-ACC-create-account 3a | Integration and UI | Unconfirmed age eligibility or terms create no account. **No test** |
| UC-ACC-create-account 3b | UI | Switching to sign-in discards entered values. Covered by: `AuthPanel.test.tsx` "typed sign-in credentials never carry over to registration or back" and "names and agreement selections reset when leaving registration"; `Home.test.tsx` "switching authentication screens discards credentials in both directions" |
| UC-ACC-create-account 4a | Integration and UI | Blank or over-long names create no account; errors appear in the form with fields kept. Covered by: `RestorationIntegrationTest` "names are required and blank or long names do not create accounts"; `AuthPanel.test.tsx` "API errors are shown within the form and retain the current fields for correction". Email and password validation: **No test** |
| UC-ACC-create-account 5a | Integration | A registered email, in any letter case, returns the generic conflict and creates nothing. **No test** |
| UC-ACC-create-account 6a | Integration | A database failure keeps no account and returns `503`. **No test** |
| UC-ACC-create-account 7, 8 | Integration and UI | Skipping from the questionnaire opens the feed. Covered by the tests listed for `UC-ACC-complete-assessment` 3a |
| UC-ACC-sign-in main | Integration and UI | A new sign-in reads only that member's saved answers; the frontend sends the CSRF cookie and header. Covered by: `RestorationIntegrationTest` "reads only the signed-in member's saved answers after a new login"; `api.test.ts` "signs in using the backend CSRF cookie and header contract" |
| UC-ACC-sign-in, accounts without names | Integration | Accounts created before names were collected can still sign in. Covered by: `RestorationIntegrationTest` "accounts created before names were collected can still sign in" |
| UC-ACC-sign-in 4a | Integration and UI | Wrong email or password returns the generic `401` message. Frontend display covered by `AuthPanel.test.tsx` "API errors are shown within the form and retain the current fields for correction". Backend response: **No test** |
| UC-ACC-sign-in 4d | Integration | An authentication service failure returns `503 SIGN_IN_UNAVAILABLE`. **No test** |
| UC-ACC-sign-in 4b, 4c, 2a | — | Not built |
| Session restore (no use case step) | UI | A reload restores the member and saved answers; a failed restore offers retry and never shows a new questionnaire. Covered by: `Home.test.tsx` "refresh restores saved answers and name directly to the article home" and "failed restoration offers retry and never displays a new questionnaire"; `memberHome.test.ts` (three tests) |
| Sign-out (no use case step) | UI | Sign-out succeeds on an empty response and shows an empty sign-in form. Covered by: `api.test.ts` "signs out successfully when the backend returns an empty response"; `Home.test.tsx` "signing out remounts an empty sign-in form" |
| UC-ACC-update-assessment steps 1–2 | Integration and UI | Only the member's own answers are returned, uncached; `204` when none; an all-skipped assessment still counts as completed; skipped and select answers display correctly. Covered by: `RestorationIntegrationTest` "reads only the signed-in member's saved answers after a new login" and "an all-skipped assessment is restored as completed"; `api.test.ts` "saved assessment retrieval is owner-session based and bypasses browser caching" and "204 means no completed assessment"; `assessmentDisplay.test.ts`; `Home.test.tsx` "profile and saved answers are accessible from the named sidebar" |
| UC-ACC-update-assessment main | Integration and UI | An update replaces answers, advances the revision and updatedAt, and an equivalent retry returns the same result; the feed changes only after a successful save. Covered by: `AssessmentUpdateIntegrationTest` "updates answers and metadata and reconciles an equivalent retry"; `api.test.ts` "assessment edits use PUT with CSRF, revision and retry identifier but no member ID"; `Home.test.tsx` "saving an edit updates recommendations only after the successful response" |
| UC-ACC-update-assessment 3a | Integration and UI | Clearing everything needs explicit confirmation and removes the old values. Covered by: `AssessmentUpdateIntegrationTest` "clearing all answers requires confirmation and removes old values"; `Home.test.tsx` "clearing all answers requires explicit confirmation before saving" |
| UC-ACC-update-assessment 3b | UI | Cancel discards draft answers and leaves the saved feed unchanged. Covered by: `Home.test.tsx` "cancel discards draft answers and leaves the saved feed unchanged" |
| UC-ACC-update-assessment 4a | Integration | Invalid updates leave the previous encrypted record unchanged. Covered by: `AssessmentUpdateIntegrationTest` "invalid updates preserve the previous encrypted record" |
| UC-ACC-update-assessment 5a | UI | A failed save keeps the edits for retry. Covered by: `Home.test.tsx` "failed saves retain edits for retry while Cancel returns to the previous snapshot". A backend test that a database failure leaves the saved answers unchanged: **No test** |
| UC-ACC-update-assessment, stale or concurrent edits | Integration | An edit against an old revision, a reused update ID, or two simultaneous edits cannot overwrite newer answers. Covered by: `AssessmentUpdateIntegrationTest` "stale edits and reused identifiers cannot overwrite newer answers" and "simultaneous edits cannot silently overwrite each other" |
| UC-ACC-update-assessment, authorization | Integration | Updates need a session, a CSRF token and an assessment owned by that session. Covered by: `AssessmentUpdateIntegrationTest` "update requires authentication CSRF and an assessment owned by the session" |

The automated API tests are in
`backend/src/test/java/com/welllive/backend/AssessmentApiIntegrationTest.java`.
The answer-protection unit test is in
`backend/src/test/java/com/welllive/backend/AssessmentAnswerProtectorTest.java`.
They cover authentication, CSRF, fixed form delivery, section validation,
protected persistence, version and value rejection, idempotent retry and
concurrent identical submissions. Run the tests with
`mvn -f backend/pom.xml test`. UI-only behaviors remain to be tested with the
frontend.

## Changes to the architecture-of-record

No container or responsibility changes are proposed.

The selected stack and rejected alternative are recorded as
`KD-backend-stack` in the
[architecture-of-record](architectural-design.md#92-key-decisions). The
implementation uses the repository-root `backend/` source tree, Spring
Security sessions, AES-GCM encryption and UTC `Clock`.

**Needed, not yet made.** The update flow rejects edits made against an older
revision. [Architecture §8.2](architectural-design.md#82-other-concepts),
Persistence and concurrency, says the requirements choose no concurrent-edit
strategy and that the architecture "does not prescribe version checks".
Either that paragraph changes to record the revision check, or the check
comes out of the code. The architecture-of-record was not edited with this
as-built record.

## Open questions & risks

| Question or risk | Owner | Effect |
|---|---|---|
| Production host, managed database operations and key rotation | Team | Must be decided before deployment with real member data |
| Questionnaire collection scope, retention and explanation of use | Sarah and team | Must be recorded in OPEN-ISSUES.md; unresolved production behavior |
| Response to sensitive concern selections | Sarah and team | No alert or intervention behavior may be inferred |
| Existing member terminology versus subscriptions | Team | Resolve authorization terminology without inventing an MVP subscription gate |
| Requirements still describe placeholder questions and universal Other | Pair | Must align use case, rules and associated information before approval |
| Response semantics and stable-ID mapping | Pair and Sarah | Version 1 maps every questionnaire item; confirm the mappings and answer choices before freezing the client contract |
| Registration requires first and last name, but the `UC-ACC-create-account` Associated Information does not list them | Team | The use case needs the fields and their rules, or the code drops them |
| `UC-ACC-create-account` step 7 offers the choice to start or skip; the frontend opens the questionnaire with a skip button instead of asking first | Team | Decide whether this meets the step or a separate offer is needed |
| Clearing all answers keeps the assessment row, completion time and revision, with every answer Skipped; `UC-ACC-update-assessment` extension 3a2 says the stored answers are deleted | Team | Decide whether this meets the use case or the row must be deleted |
| Revision checks on update are not recorded in the use case or the architecture (see "Changes to the architecture-of-record") | Team | The use case and §8.2 need the rule, or the code drops it |
| Session restore on page load, sign-out and the read-only profile view have no use case step | Team | Either a use case gains the steps, or they are recorded as scope beyond the use cases |
| Sign-in throttling or lockout (4b), pending deletion (4c) and password reset (2a) are not built; architecture §8.1 says throttling blocks production sign-in | Team | Required before real member use |
| Password strength policy and the account-enumeration policy for 5a are still open | Team | The interim behavior may change |
| Default display identity (`UC-ACC-create-account` POST-2) is not set | Team | Waits on `UC-ACC-set-display-identity` |

Use fictitious assessment answers for development and demonstration
while client collection and response questions remain unresolved.
This does not by itself establish readiness for real member use.

## Working this document with your agent

The agent may draft contracts, diagrams, file mappings and tests.
The pair owns decisions; a teammate who did not draft the design
reviews and approves the pull request.

The proving slice exists to exercise the API contract, not to waive the
design-review gate. Do not merge it as a production feature or enable
assessment collection with real member data until the remaining review and
privacy/safety decisions are resolved.

## The questions test

Start a fresh agent session and provide this design, the use case,
its referenced business rules and architecture section 8.

Ask:

> List every point you would still have to guess to implement
> UC-ACC-complete-assessment. For each, say what you would guess
> and whether a wrong guess could violate a requirement.
> Do not write code.

Resolve each finding in the requirements or design, or explain why
the remaining guess cannot violate a requirement. Include the findings
and dispositions in the PR description under:

<details>
<summary>Questions test</summary>

Pending: run in a fresh session before requesting approval, once each for
`UC-ACC-complete-assessment`, `UC-ACC-create-account`, `UC-ACC-sign-in` and
`UC-ACC-update-assessment`.

</details>
