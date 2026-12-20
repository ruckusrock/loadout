# Loadout: the AI that splits work fairly

ATLAS Hackathon 2026 · **MG4 · Team Workload Balancer**

**Live site:** https://loadoutproject.netlify.app

Student project teams split work unevenly and miss deadlines. Loadout breaks a project into tasks with AI, matches each task to whoever has the skills **and** the free time, flags overload before it happens, pre-reviews submissions, and combines everyone's work into one report.

## Two portals
- **Admin (firm / team lead), no login:** find people by @username and invite them, create projects, approve the AI's picks (each one explained), overload radar, fairness score, swap requests, contribution ledger, integration report.
- **Employee & student portal (`/member`), username + password:** sign up as a 🎓 student (join many groups) or 💼 employee (one firm at a time, until that firm removes you). Accept join requests, then do your tasks with an AI pre-review, and earn XP, levels, streaks and badges.
- Log in with your @username or email. **Forgot password?** uses a code emailed to you or your one-time recovery code. Emails stay private.
- The lead also has a **my tasks** tab for the tasks the AI gave them.

Onboarding asks **Student project team** (quick setup) or **Firm** (full firm profile → AI tunes phases, skills, vocabulary, workflow and overload rules).

## Evidence and tests
- **`/evidence` page:** who it's for, cited research, a comparison with chat groups and task boards, sample-case results and user tests (filled in only after real tests; edit `lib/evidence.ts`).
- **`npx tsx scripts/sample-cases.ts`:** runs made-up teams through "split evenly", "most skilled gets it" and Loadout's engine.
- **`node scripts/bad-input-test.mjs http://localhost:3000`:** sends awkward input to every AI route and fails on any crash.
- **`docs/PITCH_SCRIPT.md`:** a timed 75-second pitch script.

## Run locally
```bash
npm install
cp .env.example .env.local   # add your GEMINI_API_KEY from Google AI Studio (optional: without it, offline mode)
# the people directory uses an in-memory store locally; on Vercel it needs Upstash Redis (Storage tab)
npm run dev
```

## Deploy (public, no login)
Deploy to Vercel, connect an **Upstash for Redis** database from the project's Storage tab (it adds `KV_REST_API_URL` / `KV_REST_API_TOKEN`), and set `GEMINI_API_KEY` (from https://aistudio.google.com/apikey) in the project's environment variables. On Netlify: Project configuration → Environment variables. The homepage has cards to create a student or firm team, plus a log-in / sign-up form for employees and students.

## How the AI is used
Runs on **Google AI Studio (Gemini)**: `gemini-3.8-flash`, falling back to `gemini-3.5-flash-lite`, with JSON-schema output. It's called only from server routes, so the key never reaches the browser.

| Feature | Route | What the AI does | Checks applied |
|---|---|---|---|
| Workspace setup | `/api/ai/setup` | reads the team/firm profile → phases, skills, words, stages, overload limit | limits clamped, phases deduped |
| Project breakdown | `/api/ai/breakdown` | splits the brief into tasks with skills, hours, dependencies, "done means" | hours/levels clamped, broken + circular deps removed, unknown skills flagged |
| Pre-review | `/api/ai/review` | checks a submission against "done means" | every item covered, "ready" overruled if anything unmet |
| Integration report | `/api/ai/integrate` | combines all submissions, finds clashes + gaps, readiness % | readiness cross-checked with real progress, owners must be real members |

Who gets which task is decided by a transparent engine (`lib/engine.ts`), not the AI, so every pick can be explained.

The sample profiles in the people directory are made up.
