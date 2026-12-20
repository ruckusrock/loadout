# Loadout: the AI that splits work fairly

ATLAS Hackathon 2026 · **MG4 · Team Workload Balancer**

**Live demo (no login):** https://loadout-pearl.vercel.app

Student project teams split work unevenly and miss deadlines. Loadout breaks a project into tasks with AI, matches each task to whoever has the skills **and** the free time, flags overload before it happens, pre-reviews submissions, and combines everyone's work into one report.

## Two portals
- **Admin (firm / team lead), no login:** find people by @username and invite them, create projects, approve the AI's picks (each one explained), overload radar, fairness score, swap requests, contribution ledger, integration report.
- **Employee & student portal (`/member`), username + password:** sign up as a 🎓 student (join many groups) or 💼 employee (one firm at a time, until that firm removes you). Accept join requests, then do your tasks with an AI pre-review, and earn XP, levels, streaks and badges.
- Log in with your @username or email. **Forgot password?** uses a code emailed to you or your one-time recovery code. Emails stay private.
- The lead also has a **my tasks** tab for the tasks the AI gave them.

Onboarding asks **Student project team** (quick setup) or **Firm** (full firm profile → AI tunes phases, skills, vocabulary, workflow and overload rules).

## Run locally
```bash
npm install
cp .env.example .env.local   # add your GROQ_API_KEY (optional: without it, offline mode)
# the people directory uses an in-memory store locally; on Vercel it needs Upstash Redis (Storage tab)
npm run dev
```

## Deploy (public, no login)
Deploy to Vercel, connect an **Upstash for Redis** database from the project's Storage tab (it adds `KV_REST_API_URL` / `KV_REST_API_TOKEN`), and set `GROQ_API_KEY` in the project's environment variables. The demo buttons on the homepage load fictional data, so judges never need an account.

## How the AI is used
Runs on **Groq** (`openai/gpt-oss-120b`, strict JSON-schema mode), called only from server routes.

| Feature | Route | What the AI does | Checks applied |
|---|---|---|---|
| Workspace setup | `/api/ai/setup` | reads the team/firm profile → phases, skills, words, stages, overload limit | limits clamped, phases deduped |
| Project breakdown | `/api/ai/breakdown` | splits the brief into tasks with skills, hours, dependencies, "done means" | hours/levels clamped, broken + circular deps removed, unknown skills flagged |
| Pre-review | `/api/ai/review` | checks a submission against "done means" | every item covered, "ready" overruled if anything unmet |
| Integration report | `/api/ai/integrate` | combines all submissions, finds clashes + gaps, readiness % | readiness cross-checked with real progress, owners must be real members |

Who gets which task is decided by a transparent engine (`lib/engine.ts`), not the AI, so every pick can be explained.

All people, teams, firms and clients in the demo are made up.
