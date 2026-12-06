# Traceability Matrix

**Project:** Well Live
**Team:** Team 07
**Version:** 0.1
**Last checked:** 2026-12-05, drafted by Claude Code for William Schuller from the code on branch `will3`. Every row still needs a person to open the document at the other end and confirm it.

---

_**How to use this template.** Instructions appear in italic square brackets. Fill in underneath them and leave them in place until the document is stable._

_**What this file is.** The map of your project, from the reason something exists to the thing that does it. Every other document owns its own contents; this one owns the **links between them**, so nobody has to restate anything to find out what connects to what._

_**Why it exists before any code does.** The question it answers in week 4 is "did we specify everything we promised, and nothing we did not?" The question it answers in week 12 is "this broke, what was it supposed to do, and who asked for it?" Those are the same question, and the file that answers the second one is the file you started in week 4. Starting it later means reconstructing links from memory, which is the same work done worse._

_**It grows.** Week 4 fills in two tables. Week 8 adds the columns for design, code, and tests once those exist, and the tables below leave room for them. Do not add empty columns now._

_**Run the checks by hand this week.** Each table below ends with two checks. They are cheap, and they fail loudly. Hand the whole file to your agent and ask it to run them, then verify what it tells you, because a check reported as passing by the thing that also wrote the table is not evidence._

---

## 1. Feature to use case area

_[Your vision and scope lists product **features** (`FEAT-<slug>`), each a capability a stakeholder can see. Your use case file groups behavior into **use case areas** (`UC-<AREA>-*`). This table connects them, and it is where **business objectives attach**: the objective hangs on the feature, and every use case underneath inherits it. That is why the objective is named here once, rather than repeated on forty use cases._

_Features and areas are deliberately many-to-many. A feature that lands on exactly one area is probably too narrow, and a feature that reads "create, edit, and delete X" is a list of use cases wearing a feature's clothes._

_Worked example from Project Pulse removed; the rows below are Well Live's.]_

Rows cover only the features with a built use case. The other features in [vision and scope §4.2](requirements/vision-and-scope.md#42-major-features-and-scope) are not yet entered, so check 1 below cannot pass until they are.

| Feature | Business objectives | Use case areas |
|---|---|---|
| `FEAT-account-profile` | `BO-intake-completion`, `BO-retention-rate` (not attached in vision and scope; taken from Angelette Munoz's revision of this file on `main`, commit `931f112`, for the team to confirm) | `ACC` |
| `FEAT-personalized-content` | `BO-health-literacy`, `BO-content-credibility` (same source and status as above) | `CON` |

Vision and scope §4.3 names `FEAT-general-content` as the MVP feature, but §4.2 does not define it. The use cases treat it as the non-personalized first version of `FEAT-personalized-content`, and this table follows them.

_[An enabling feature that serves no measurable objective on its own says so, as the second row does. That is different from forgetting to fill the column in.]_

**Checks.**

1. **Every feature has at least one area.** A feature with none means your vision promises something nobody has specified.
2. **Every area is reached by a feature.** An area no feature points at means you have use cases no stakeholder asked for.

---

## 2. Business rule to what enforces it

_[A business rule is a property of your client's business, so it has no implementation of its own. What it has is a set of requirements that enforce it, and this table is how you find them. Rules are **cited, never restated**: the rule's text lives in `business-rules.md` and nowhere else, and this table holds only the identifier and the links._

_The **Source** column is duplicated here from `business-rules.md` on purpose, and it is the one exception in this file. It is the column reviewers and clients actually read, and a rule whose source is one click away is a rule nobody checks._

_Worked example from Project Pulse removed; the rows below are Well Live's.]_

Rows cover the rules named in the Business Rules field of a built use case, and the "Enforced by" column lists only built use cases. Rules cited only by unbuilt use cases (`BR-subscription-model`, `BR-pseudonymous-option`) are not yet entered. "Cited, no step" means the use case names the rule, but no step, extension or field of it enforces the rule.

| Business rule | Source | Enforced by |
|---|---|---|
| `BR-account-required` | `well-live-pitch-summary.md`, Candidate MVP Scope, Account and Subscription Access. Candidate | `UC-ACC-create-account` step 6; `UC-ACC-sign-in` steps 4–5; `UC-CON-browse-feed` PRE-1 |
| `BR-non-diagnostic` | Technical assessment (`napkin.md`, "The Hard Part") and the pitch summary's Candidate Quality and Safety Requirements, "Safety". Candidate | `UC-ACC-create-account` step 2 (education-not-advice statement); `UC-ACC-complete-assessment` step 2 and Description; `UC-CON-browse-feed` Associated Information ("Feed ordering": not medical inference); `UC-CON-read-content` step 3 (disclaimer) |
| `BR-no-mandatory-health-disclosure` | `well-live-pitch-summary.md`, Candidate MVP Scope, Member Profile and Goals | `UC-ACC-create-account` Associated Information (no health fields) and step 7; `UC-ACC-complete-assessment` step 2 (every question optional), step 4 and extension 3a; `UC-ACC-update-assessment` extension 3a |
| `BR-health-data-protection` | Technical assessment (`napkin.md` §1, "HIPAA-compliant Session & Token Management") and vision and scope, `RI-privacy-breach` mitigation | `UC-ACC-sign-in` Associated Information (no assessment data before authentication); `UC-ACC-complete-assessment` Associated Information (sensitive fields encrypted, never shown to others); `UC-ACC-update-assessment` Associated Information (same fields) |
| `BR-not-medical-device` | Technical assessment (`napkin.md`, Kill Risks, "Regulatory & Privacy Non-Compliance") and vision and scope, `AS-app-store-clearance` | `UC-ACC-complete-assessment` Description (does not diagnose, score or infer a condition) |
| `BR-five-pillars` | Original project brief (`napkin.md` §7, "Educational topics encompass") | `UC-ACC-complete-assessment`: cited, no step. `UC-CON-browse-feed`: cited, no step |
| `BR-content-review` | Technical assessment (`napkin.md`, "Human-in-the-Loop Clinical Review") and the pitch summary's Candidate Quality and Safety Requirements, "Credibility". Candidate | `UC-CON-browse-feed` Associated Information (only published items appear); `UC-CON-read-content` PRE-2 |
| `BR-ad-free` | Vision and scope, business opportunity statement. Candidate | `UC-CON-browse-feed`: cited, no step |
| `BR-no-clinical-services` | `business-rules.md` §1.2 Scope, from the original client brief; also the pitch summary's "Potential Post-MVP Scope" | `UC-CON-read-content`: cited, no step |

**Checks.**

1. **Every rule is enforced by something.** A rule with an empty third column is a policy your software ignores. That may be the right answer, and it is only the right answer if you decided it on purpose. Write the decision in `OPEN-ISSUES.md` rather than leaving the cell blank.
2. **Every requirement that cites a rule cites one that exists.** Search your use cases and specification for every `BR-` identifier and confirm each one is defined in `business-rules.md`. This is the check that catches a draft citing `BR-late-penalty` because a late penalty is the kind of thing a course usually has. A generated document cites plausible identifiers with complete confidence, and nothing else in your process will notice.

---

## 3. From here (week 8)

_[Leave this section as it is until week 8. It says what the two tables above grow into, so that nobody restructures the file in the meantime._

_In week 8 the spine extends past the use case: **business objective → feature → use case area → use case → design → code → test.** A third table arrives with one row per use case and columns for the design element, the source files, and the tests, tracked as two separate states, built and verified, so that a use case which is built but untested stays visibly unverified rather than being absorbed into a single "done".]_

Rows cover the six use cases with code. **Built** says whether every step and extension in the use case has code. **Verified** says whether every built flow has a passing test; the gaps are listed in the design's Tests table. All 21 backend tests (`mvn -f backend/pom.xml test`) and 45 frontend tests (`npm test -- --watchAll=false` in `frontend-ionic/`) passed on 2026-12-05. No design here has been approved.

| Use case | Design | Source files | Tests | Built | Verified |
|---|---|---|---|---|---|
| `UC-ACC-create-account` | [acc.md, UC-ACC-create-account](design/acc.md#uc-acc-create-account) | `backend/.../auth/AuthController.java`, `AuthService.java`, `RegisterRequest.java`; `config/SecurityConfig.java`; migrations `V1`, `V2`; `frontend-ionic/src/components/AuthPanel.tsx`, `pages/Home.tsx`, `api.ts` | `RestorationIntegrationTest`, `AssessmentApiIntegrationTest` (CSRF); `AuthPanel.test.tsx`, `Home.test.tsx`, `api.test.ts` | Partly: steps 7–8 (skip choice) and POST-2 (display identity) not built | Partly: no test for 3a, 5a, 6a, or email and password validation |
| `UC-ACC-sign-in` | [acc.md, UC-ACC-sign-in](design/acc.md#uc-acc-sign-in) | `backend/.../auth/AuthController.java`, `MemberUserDetailsService.java`, `LoginRequest.java`; `config/SecurityConfig.java`; `frontend-ionic/src/components/AuthPanel.tsx`, `pages/Home.tsx`, `memberHome.ts`, `api.ts` | `RestorationIntegrationTest`; `api.test.ts`, `AuthPanel.test.tsx`, `Home.test.tsx`, `memberHome.test.ts` | Partly: 4b, 4c and 2a not built; step 5 opens the questionnaire, not the feed, when no assessment is saved | Partly: no backend test for 4a or 4d |
| `UC-ACC-complete-assessment` | [acc.md, UC-ACC-complete-assessment](design/acc.md#uc-acc-complete-assessment) | `backend/.../assessment/` (`AssessmentController`, `AssessmentService`, `AssessmentDefinition`, `AssessmentSubmission`), `security/AssessmentAnswerProtector.java`, migration `V1`; `frontend-ionic/src/pages/Home.tsx`, `api.ts` | `AssessmentApiIntegrationTest`, `AssessmentAnswerProtectorTest`; `Home.test.tsx`, `api.test.ts` | Partly: extension 3a (skip the whole assessment) has no frontend control | Partly: the design lists UI tests (4a follow-up, 4b, 7a, 9a, family follow-up) with no frontend test |
| `UC-ACC-update-assessment` | [acc.md, UC-ACC-update-assessment](design/acc.md#uc-acc-update-assessment) | `backend/.../assessment/AssessmentController.java`, `AssessmentService.java`, `AssessmentUpdate.java`, `SavedAssessmentResponse.java`; migration `V3`; `frontend-ionic/src/components/SavedAssessmentView.tsx`, `pages/Home.tsx`, `assessmentDisplay.ts`, `api.ts` | `AssessmentUpdateIntegrationTest`, `RestorationIntegrationTest`; `Home.test.tsx`, `api.test.ts`, `assessmentDisplay.test.ts` | Yes, except that 3a2 keeps the row with every answer Skipped rather than deleting it (open question in the design) | Partly: no backend test that a database failure (5a) leaves saved answers unchanged |
| `UC-CON-browse-feed` | [con-educational-content.md, UC-CON-browse-feed](design/con-educational-content.md#uc-con-browse-feed) | `frontend-ionic/src/data/articles.ts`, `components/ArticleLibrary.tsx`, `pages/Home.tsx` | `articles.test.ts`, `ArticleLibrary.test.tsx`, `Home.test.tsx` | Partly: a static four-item demo with no content store, paging (steps 4–5), published state, format or date; ordering uses assessment answers, which the use case defers past the MVP | Partly: the built flows are tested; 2a, 2b and 5a are not built |
| `UC-CON-read-content` | [con-educational-content.md, UC-CON-read-content](design/con-educational-content.md#uc-con-read-content) | `frontend-ionic/src/components/ArticleLibrary.tsx`, `data/articles.ts` | `ArticleLibrary.test.tsx` | Partly: no last-reviewed date, format or source list; 4b not built | Yes for the built flows (main, 4a, step 4) |

---

## Working this document with your agent

_[Delegate: running both checks and reporting what fails; finding every `BR-`, `FEAT-`, and `UC-` identifier cited anywhere in `docs/` and listing the ones with no definition; regenerating the second table from the Business Rules fields of your use cases after you have edited them._

_Keep human: whether an area with no feature is a missing feature or a use case that should not exist, and whether an unenforced rule is an oversight or a decision. Both are questions about your client's business, and the answer is not in your repository._

_**The specific failure to watch for:** an agent asked to "fill in the traceability matrix" produces a complete, well-formed table in which every cell is populated and some of the links are invented. A blank cell is information. A confidently wrong link is worse than no link, because it makes the check pass. Verify every row you did not write yourself by opening the document at the other end.]_
