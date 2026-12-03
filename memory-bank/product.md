# Product context

PM-facing product truth for **Roleplay**. How the engine is built lives in [engineering.md](engineering.md).

---

## 1. What it is

An embeddable **Practice** and **Assessment** engine for conversational skills. Learners talk through realistic scenarios (chat or voice) with an AI counterpart, then get criterion-level feedback grounded in the transcript. The same content package drives both modes; the platform applies formative vs summative policy on top.

It ships as a host-agnostic player (e.g. LearnPack markdown fence or iframe embed)—not a single vertical SaaS UI.

---

## 2. Why now

Two jobs matter most in education and workforce training:

1. **Train via roleplay** — Role-based rehearsal is engaging and forces production (say or write something under pressure). That demands real understanding, not recognition on a quiz.
2. **Assess via conversation** — Many traditional assessments are easy to game with AI (take-home essays, static quizzes). Live or session-based conversational assessment raises the bar: it is **harder to game than async written tests**, which is the framing we use (soft, not “cheat-proof”).

Together: rehearse the conversation that matters, then evaluate the same skill in a dialogue that carries more signal than a multiple-choice proxy.

---

## 3. Value proposition

Help people and organizations **rehearse and evaluate high-stakes human conversations**—before they count, and when they need a credible grade.

Practice and Assessment are **equal** product pillars: one engine, two jobs, shared content.

---

## 4. Who it’s for

| Layer | Who |
|--------|-----|
| **Company buyers** | Organizations that need to **train or assess** conversational skills at scale |
| **Individual buyers/users** | People preparing for **job interviews** or other high-stakes human-to-human interactions |
| **Beachhead (priority)** | **Sales teams** → **Education** → **HR / onboarding** |
| **Long-tail / vision** | Any domain where someone must say the right thing under social pressure |

### Rehearsal use-case clusters (vision)

| Cluster | Examples |
|--------|----------|
| **Revenue** | Discovery, demos, objection handling, renewals, negotiation |
| **Talent** | Interview prep (candidate), interviewer calibration, behavioral/STAR |
| **People ops** | Onboarding scenarios, performance reviews, feedback delivery |
| **Support & success** | Escalations, churn saves, difficult customer conversations |
| **Leadership** | Tough 1:1s, crisis messaging, stakeholder alignment |
| **Professional skills** | Pitches, oral exams, compliance/ethics vignettes, language-for-work |
| **Self-serve** | Salary negotiation, networking intros, personal “dry run before it counts” |

The list is intentionally large; the product stays **methodology-agnostic** (SPIN, MEDDIC, STAR, …) so new verticals do not require a forked engine.

---

## 5. Jobs to be done

- **Company:** Get skill lift and/or assessment signal without relying only on hackable quizzes.
- **Individual:** Dry-run the conversation before the real interview or high-stakes interaction.
- **In-session learner:** Practice or prove the skill in a realistic dialogue with clear criteria.

---

## 6. Product principles

1. **Dual mode, one package** — Practice and Assessment share content; policy differs by mode.
2. **Methodology-agnostic** — Frameworks are data (templates → packages), not hardcoded control flow.
3. **Evidence-backed feedback** — Rubric criteria tied to transcript evidence; incomplete scoring fails closed.
4. **Host-agnostic delivery** — Native mount or iframe protocol for LMS / LearnPack / embeds.
5. **Integrity (soft claim)** — Conversational assessment is harder to game than typical async tests; assessment mode tightens coaching, resume, and completion rules accordingly.

---

## 7. Scope

**In:**

- Practice and Assessment modes
- Chat and voice conversations
- Rubric scoring, progressive feedback, debrief
- Embeddable player + host gradebook events
- Versioned methodologies and fixtures as content

**Out (TBD):**

- Full authoring studio UX, proctoring, live human interviewer-in-the-loop, and adjacent surfaces — undecided; do not promise in marketing until locked.

---

## 8. Current go-to-market offer

**Free public wedge:** AI engineering interview practice (`ai-eng-project-story` / LOPRP) on `roleplay.4geeks.com`, free for anyone with a **4Geeks account** (account creation is free). Positioning: rehearse the project deep-dive conversation before the real interview; criterion-level feedback from the transcript.

Social drafts: `social/linkedin-ai-eng-interview-free.md`, `social/twitter-ai-eng-interview-free.md`.

---

## 9. Success

**Qualitative (near term):**

- Credible practice loops that feel like real conversations
- Assessment attempts that produce usable, evidence-backed signal
- Adoption progressing beachhead-first: sales → education → HR (plus this free AI-eng interview wedge for individuals)

**Metrics (stubs until instrumented):**

- Completion / pass rates by mode
- Time-to-first-successful scenario
- Host embed adoption (LearnPack / iframe)
- Rubric reliability (retry-grade rate, fail-closed frequency)
- Free AI-eng practice: sign-ups → first session → completion

---

## Further reading

| Doc | Audience |
|-----|----------|
| [engineering.md](engineering.md) | Architecture for recruiters / senior eng |
| [../README.md](../README.md) | Quick start |
| `social/` | Draft social publications |
