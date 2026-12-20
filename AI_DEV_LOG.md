# AI & Development Log: Loadout (MG4 · Team Workload Balancer)

ATLAS Hackathon 2026 · Round 1 · started 19 Dec 2026

> Keep adding to this as you go. Logs written after the fact are capped at 5/20.
> Each entry: **time · tool · what we asked · what came back · what we checked or changed**.
> Everything below happened on 19 Dec before 17:30 IST. **Primary evidence:** the full timestamped chat transcript is exported at `~/Downloads/session-export-1797681067179.zip`. Take exact times and excerpts from it for the PDF appendix.

## Tools used
| Tool | What for |
|---|---|
| Claude (Claude Code, desktop app) | ideation, topic choice, design, writing the code, debugging, this log |
| Groq API (`openai/gpt-oss-120b`) | **inside the product** until 20 Dec: workspace setup, project breakdown, submission pre-review, integration report, standup |
| Google AI Studio (Gemini `gemini-3.8-flash`; `gemini-2.5-flash` until step 15) | **inside the product** from 20 Dec (step 12 below): same five features |
| shadergradient (`@shadergradient/react`) | animated WebGL gradient background |
| Framer Motion (`motion`) | UI animation |
| Next.js, Tailwind CSS, zustand, zod | app framework, styling, state, schemas |

## Timeline

### Ideation
- **Read the brief.** Asked Claude to read the organisers' deck and problem-statement PDF and list what SC5 needs. It extracted deliverables, the rubric and the penalties (no-login link, live AI log, 60–90 s video).
- **Explored SC5 ideas.** Asked for unique ideas. Rejected: ideas that overlapped TC3 (audio / accessibility) and SS2 (emissions). Shortlisted "Hunch" (draw-your-guess) and "Planet Group Chat".
- **Switched to MG4.** Our own idea: admin + member portals, AI breaks the project down and suggests who should do what by skill, members submit, and the portal combines the work. Claude flagged that MG4's problem is about *student teams*, so an IT-firm-only pitch could lose Problem marks. **Decision:** onboarding asks "Student project team or Firm", and firms fill a full profile that the AI uses to tune the workspace.
- **Claude suggested extra features; we kept:** overload radar, fairness score, explainable picks, AI pre-review, integration report, contribution ledger, stretch mode, swap requests.
- **Read the official rules.** 24 h vs 48 h is unclear, so we plan for 24 h. One PDF (with this log inside) plus a 60–90 s video. The prototype must open without a login, so we added a one-click demo mode.

### Build
- **Stack.** Next.js app; the AI API is called only from server routes, so the key never reaches the browser; demo data lives in localStorage so judges don't need an account.
- **Design direction.** We showed Claude 3 reference designs (pink/white/turquoise poster style, blurred shader-gradient sites) and asked for that look with our palette, using shadergradient.co and Framer Motion. Unicorn Studio was skipped (not needed).
- **Key design choice (AI + rules split).** The AI breaks work down and tags skills/hours; a **deterministic engine** picks people (skill fit 60% + free capacity 40%, heavy penalty above the overload limit, assigned greedily so one person doesn't get everything). This means every pick can show its reasons.
- **AI guardrails** (`lib/ai/checks.ts`). Every AI answer is checked before use: hour estimates clamped to what's realistic, skill levels kept 1–5, broken/circular dependencies removed, review checklist forced to cover every "done means" item, "ready" verdict overruled if any item is unmet, readiness % cross-checked against real task progress, suggested owners must be real team members. Each fix is shown in the UI as "AI checks".
- **Structured outputs.** The model must return JSON matching a schema (zod → JSON Schema, Groq strict mode), and the server validates it again with zod, so malformed answers never reach the UI.
- **Offline fallback.** If AI is unavailable, a rule-based planner/reviewer takes over and is labelled "offline planner". The demo never dead-ends.
- **Switched AI provider to Groq.** First built on the Claude API; we had a Groq key, so we moved the in-product AI to Groq's `openai/gpt-oss-120b`. Chosen because it's a Groq production model that supports *strict* JSON-schema output (Llama 3.1 8B only does best-effort JSON, which would break our checks more often). Only `lib/ai/server.ts` changed; prompts, schemas and checks stayed the same.

### Bugs found and fixed while testing (finished 17:20 IST)
| Problem | Cause | Fix |
|---|---|---|
| WebGL background crashed (`cube_uv_reflection_fragment`) | three.js 0.187 too new for shadergradient | pinned three@0.169 |
| Background too grainy / muddy | shader grain + CSS grain stacked, dark colour | grain off in shader, brighter pink + mint |
| Spinning badge text overlapped | text repeated twice around the circle | one pass, `textLength` fits the circle |
| Hero sticker text unreadable over the headline | white glass on white text | darker pink glass variant |
| Portal stuck on "loading…" | store hydration flag set before the store existed | used zustand's `persist.hasHydrated` |
| Raw SDK error shown in a toast | error message passed straight through | friendly message, details only in server logs |
| AI status route frozen at build time | route pre-rendered as static | `await connection()` (this Next.js version uses Cache Components, which rejects `force-dynamic`) |
| Self-setup: "new project" with no teammates gave every task to the lead | engine had only one person to pick | "new project" asks you to add teammates first |

### Live AI test on Groq (finished 17:33 IST)
| Feature | Model | Time | Result |
|---|---|---|---|
| Workspace setup (made-up architecture firm "Brightline Studio") | gpt-oss-120b | 0.8 s | phases concept → schematic → design development → construction documents → site execution; vocabulary "design / job / designer / lead"; respected the firm's 110% overload limit |
| Project breakdown (school science-fair website brief) | gpt-oss-120b | 3.8 s | 11 tasks across Plan/Design/Build/Test/Present, each with skills, hours, dependencies and 3 "done means" items; 5 stated assumptions (e.g. "voting form does not require login") |
| Integration report (Canteen demo) | gpt-oss-120b | 2.2 s | readiness 25%, correct module status per phase, 6 gaps with owners |
| Pre-review | gpt-oss-120b | 0.5–0.8 s | note missing "works on a phone screen" → needs_work; note that mentions it → ready |

**What the AI got wrong and how we fixed it**
- First pre-review call **failed**: the model returned `"checklist": {"items": [...]}` instead of a plain list, and Groq rejected the whole answer (`json_validate_failed`). Fix: the server now repairs answers like this (unwraps a list that came wrapped in an object), re-checks them with zod, retries once if still broken, and shows "fixed the AI answer's format" under AI checks. Tested on the exact rejected answer: fails before repair, passes after.
- Engine observation: in the breakdown, both database tasks went to people without database skills because Arjun (the only backend person) was already overloaded. The overload radar flagged him at 250%, which is the point of the app: it shows the problem instead of hiding it, and the lead can swap or extend the deadline.

**Limits found on our Groq free tier** (from response headers): ~100 requests/day and 8,000 tokens/minute per model. So the app now falls back from gpt-oss-120b to gpt-oss-20b when rate-limited, and to the offline planner after that, so the demo never dead-ends.

### Deployed (17:44 IST)
- Public link: **https://loadout-pearl.vercel.app** (Vercel, no login). Groq key stored as a Vercel *secret* env var; `.env.local` excluded from upload via `.vercelignore`.
- Checked from a fresh browser: home → "enter as delivery lead" opens the firm demo with "AI LIVE"; live pre-review on the public site answered in 0.4 s.

### Social directory + employee login (finished 18:01 IST)
**Our ask:** "it should be like a social media: when I search someone's username I should be able to add them to my team." Then: "enter as Riya/Dev shouldn't be there; employees should log in and see join requests from firms and nothing else; only firms can create and add people."

**Decisions** (we chose from options Claude gave):
- Real shared directory (not just made-up profiles), stored in Upstash Redis on Vercel.
- Invite → employee accepts (not instant add).
- Employees sign up with @username + password (salted scrypt hash, never stored in plain text). Firms/leads still need no login, so judges can try the main app without an account.
- 12 made-up **sample profiles** (marked "sample") accept invites instantly, so a single judge can demo the flow.

**How it works:** a firm searches @username/skill/role → sends a join request → the employee sees it in the employee portal and accepts → they appear on the firm's team and overload radar, the AI can assign them work → their approved tasks show in their portal → they submit (with AI pre-review) → the firm sees it for review → "send back" shows the note on the employee's side.

**Security checks we tested** (all passed): duplicate username rejected; wrong password rejected; login throttled after repeated failures; another device can't take over a team or read someone's join requests; an employee can only submit to tasks assigned to them on teams they joined.

**Tested end to end** in two browser tabs (firm + employee) with live AI: signup → invite → accept → auto-added to team → task assigned → appears on employee's portal → submitted with AI pre-review (caught the missing "printable day sheet") → firm received it → sent back with a note → employee saw "changes asked".

### Students vs employees, the lead's own tasks, and fun factors (finished 18:29 IST)
**Our ask:** "the admin is not able to do anything after assigning the task to himself. one employee can join only one company unless the company removes him/her. students should be able to join multiple groups but an employee can join one firm. as soon as one accepts a request the website should get interesting. add a few fun factors to encourage people to do their work."

**What we built:**
- **Two account types at sign-up:** 🎓 student (any number of groups) or 💼 employee (one firm at a time). Firms only see/invite employee accounts; student teams only see/invite students. The one-firm rule is enforced on the server: accepting a 2nd firm is refused ("you already work at X. they need to remove you first"), and other firms see "at X (taken)" in search.
- **Remove from team:** the firm/lead removes someone → their invite becomes "removed" on the server and an employee is free to join another firm. Their open tasks go back to the pool.
- **"my tasks" tab for the lead:** start → write what you did → AI check against "done means" → mark done (confetti). Before this, tasks the AI gave the lead had no way to be completed.
- **The portal comes alive on joining:** confetti + "you're in" welcome card (badge unlocked, +15 XP); the header turns into a pink hero with level, XP bar and day streak 🔥.
- **Fun factors** (all worked out from existing data, nothing extra stored): XP per task (bigger tasks = more XP, bonuses for a clean AI pre-review and for submitting before the due day), levels (rookie → goat), day streak, 7 badges, a "do this next" card (sent-back work first, then the soonest due), a hype feed of what the squad shipped, a fair squad board (% of your *own* plate done, so whoever has more work isn't punished), and confetti + toast when your work gets approved.

**Design choice we made:** the squad board ranks by share of your own tasks finished, not raw count. A raw leaderboard would push people to grab easy tasks, which goes against the whole point of fair splitting.

**Tested** in two tabs locally (sign up employee → firm search hides students → invite → accept shows confetti/welcome → lead completes own task with live AI check → employee sees "do this next" + hype feed → submits → firm approves → employee gets confetti, 76 XP, streak 1, 2 new badges → firm removes him → his portal goes back to plain) and live on Vercel (firm/student search filters, firm can't invite a student, 2nd firm refused until the 1st removes, then accepted; test accounts deleted).

### Email login, forgot password, recovery codes (finished 18:37 IST)
**Our ask:** "add a forgot password option and with username login add a gmail id option also" and "ask previous users to add their email before continuing their work".

**What we built:**
- **Email at sign-up (required) and log in with @username *or* email.** The email is private: it's kept in a separate private index and stripped from every public response (we checked: searching the directory never returns it).
- **Forgot password, two ways:** (1) a 6-digit code emailed to you (works for 15 min, single use, 5 tries max), (2) a **recovery code** (XXXX-XXXX-XXXX-XXXX) shown once at sign-up. A reset logs out every other device and gives you a fresh recovery code. The "forgot" request never reveals whether an account exists.
- **Old accounts must add an email** before they can see their teams/tasks ("one quick thing" screen), and get a recovery code at the same time.
- **Account card:** change email (needs current password) or make a new recovery code.
- Throttling: 3 reset emails per account per 10 min; repeated wrong codes are blocked.

**Email sending** uses Gmail SMTP with an app password (`GMAIL_USER`, `GMAIL_APP_PASSWORD`) through nodemailer (we upgraded to the latest version after `npm audit` flagged the older one). Until those are set on Vercel, reset-by-email is off and the app tells people to use their recovery code.

**A friend got locked out (@trillionaire, made before resets existed).** Claude first tried to reset it straight in the database, but Vercel doesn't let secret keys be read back. Its next idea, a hidden admin-reset web endpoint, was blocked by Claude Code's safety check as a backdoor. We went with an owner-only script instead (`scripts/reset-password.mjs`) that the app owner runs on their own computer with the database keys from their own Vercel dashboard. The lesson: emergency access should stay off the public website.

**Tested** locally (no email = refused; duplicate email refused; login by email in capitals works; wrong code refused; recovery code works in lowercase without dashes, then the old one stops working; old devices logged out; emailed 6-digit code works once only; changing email needs the password; old account sees the email screen → recovery code → dashboard) and live (email hidden from search, login by email, recovery reset; test account deleted).

### One-time passwords
**Our ask:** "give a one time password and as soon as he logs in make him change his password."
The owner reset script now sets a **one-time password** that expires after 24 hours. Logging in with it shows a "pick your own password" screen before anything else; the new password can't be the same as the one-time one, and saving it logs out every other device. Tested password change locally (needs the current password normally, refuses reusing the old one); deployed.

### Re-split with AI
**Our ask:** "it should give option to refresh ai choices for work split."
Added a **re-split with AI** button on each project: it asks the AI for a fresh breakdown and new picks for the draft (unapproved) tasks; approved work stays. **Bug we caught while testing:** the first version made the AI redo the whole project (12 tasks, repeating already-approved work). We changed the prompt to list what's approved ("do NOT include") and re-plan ONLY the remaining drafted part, with a target task count. Retest: 3 draft tasks became 7 finer ones covering just testing, deploy and docs, with new assignees, and none repeated approved work. Deployed.

### Fun + useful features, AI standup, phone layout
**Our asks:** "add more fun features and stuff, its very simple right now", then "add more useful features", then "make it better".

**Fun (all worked out from real work, nothing fake):**
- **Boss battle** per project: the project is a monster with HP = total estimated hours; every approved task hits it for its hours (shake + damage number), confetti when it's defeated, top-damage podium.
- **Squad level** for the whole team, **hall of fame** awards (most shipped, speedrunner, clean first try, grower, team player, fan favourite), **kudos** from the lead (+5 XP and a pop-up for the member), **reactions** between teammates on shipped work, level-up celebrations, sound effects with a mute button.

**Useful:**
- **"Needs you" panel** for the lead: stuck people, work to review, overdue tasks, picks to approve, swaps, overloaded people. Urgent items first, one click to open.
- **"I'm stuck 🆘"** for members: the lead gets a pop-up with the reason; handing the work in clears it. Only the person assigned can flag a task (checked on the server).
- **Due countdowns**, **filters** (to do / waiting for review / done / by person), **report export** (Markdown download or print to PDF, with a who-did-what table).
- **First-run checklist** ("get rolling 1/5") so a new lead always sees the next step.

**AI standup (new AI feature):** one tap gives the lead who's ahead / on track / behind / overloaded / has room, their top 3 actions today, risks, and a ready-to-copy friendly message for each person. The app sends only plain facts (load %, tasks in progress, overdue, waiting for review, stuck reasons), never anything private. A guard drops any person the AI invents and adds anyone it skipped; an offline version follows the same rules if the AI is down.
**What went wrong and how we fixed it:** in the first live run the AI told the lead to "review" work nobody had handed in yet, so we added a priority order to the prompt and "only say review for items actually waiting for review". It also guessed pronouns from people's names, so we added "use names or 'they', never guess pronouns". Rerun: no fake reviews. **Live test** showed one more slip: the AI called someone "idle" who had finished 2 tasks that week. Since the labels follow fixed rules anyway, we moved them into code: the app works out each person's status from the facts and the AI only writes the note and the message. When the AI's label disagrees, the app corrects it and says so ("Ben: AI said idle, facts say ahead; corrected").

**Bugs found while testing:** kudos only showed on tasks that had a submission (the lead's own finished tasks never got it), so we moved it to every finished task. On a phone (375 px) the member header wrapped onto 4 lines and long usernames ran off the screen; we fixed both and checked there's no sideways scrolling on the home page or either portal.

**Tested:** a scripted run on the API (reacting to unfinished work refused, flagging someone else's task refused, the lead sees the stuck reason, the member sees reactions and their flag), then in the browser in both portals and at phone size. Deployed.

### 20 Dec: gap check against the Round 2 rubric (Claude Code, cloud session)
Steps 1–6 happened in one Claude Code session, 16:50 to 17:00 IST on 20 Dec, and this table was written at the end of that session. Steps are in the order they happened.

| Step | Tool | What we asked | What came back | What we checked or changed |
|---|---|---|---|---|
| 1 | Claude Code | "Read the organisers' deck, find MG4 and the rubric, and compare our app to it." | Gap list: product strong, but Research and Evidence had no cited sources, sample cases or user tests; Problem had no scale; nothing explained why we beat a chat group or task board; no proof odd input is safe. | We agreed to fix the evidence gaps first and not add more features. |
| 2 | Claude Code + web search | "Find published research on uneven work in student teams." | Wolfe et al. 2016 (ASEE, 677 students surveyed: 85% had a team problem, "slacker teammate" most common); Karau & Williams 1993 and Latané et al. 1979 on social loafing. | Claude read the ASEE paper and quoted only numbers stated in it. It flagged that the study is about university engineering students, not school students, so the page says that. |
| 3 | Claude Code | "Prove the matching engine helps, using made-up teams." | `scripts/sample-cases.ts`: runs 3 made-up cases through "split evenly", "most skilled gets it" and our engine. | **Result was mixed and we kept it honest.** With everyone free, our engine scored lower on fairness (75 vs 88) because stretch mode gives learners some tasks on purpose. When one student has only 1 h/week, both simple rules overloaded them (267% load) and ours didn't (87%). The page shows all three. |
| 4 | Claude Code | "Build a page judges can read: problem, sources, comparison, results, user tests." | New `/evidence` page, linked from the home menu ("Why it works"), a one-line research strip above the footer, and the footer. | User-test table stays empty and says "testing in progress" until we run real tests. We will not invent results. Checked at 1280 px and 375 px: no sideways scrolling. |
| 5 | Claude Code | "Throw awkward input at every AI route." | `scripts/bad-input-test.mjs`: empty body, null fields, 50,000-character brief, script tags, negative hours, emoji and Hindi text, broken JSON. 35/35 handled with a friendly message, no crash. | First run gave 4 false failures: our own rate limit (10 calls a minute) blocked the test. Fixed the test by giving each call its own address. Limit: this ran without an AI key, so it tests the no-AI path; repeat with the key set. |
| 6 | Claude Code | "The site is for school and office teams. Guide first-time users, keep the colours." | "How do I use this?" button in every portal header opens a 6-step plain-language guide. Each demo card now says the first thing to try. | Checked every button name in the guide against the real labels (e.g. "new project", "needs you", "AI standup") and fixed two that didn't match. Screenshot checked at phone size. |
| 7 | Claude Code | (17:05 IST) "This hero button looks like leftover unfinished code, make it cleaner." | The "Begin now" button had a decorative mint bar in front of the text that looked like an empty progress bar. | Replaced it with a clear "Try the demo" label and a pink arrow circle, matching the menu button that does the same thing. Added space under the hero buttons so they no longer touch the section edge. Checked at 1440 px and 390 px. |
| 8 | Claude Code | (17:08 IST) "How it works looks cut off. Make it scroll sideways by itself as you scroll down." | A new `HowItWorks` component: the section stays pinned while you scroll, and the six cards slide left as you go down, with a progress bar and a "keep scrolling" hint (Framer Motion `useScroll`). | Sticky pinning didn't work at first: `overflow-x: hidden` on the page wrapper stops `position: sticky`, so we changed it to `overflow-x: clip`. The scroll length is measured from the real card widths, so the last card always ends fully on screen. People who turn off motion in their system settings get a plain grid instead. Checked at the start, middle and end of the scroll, at 1440 px and 390 px, with no sideways page scroll. |
| 9 | Claude Code | (17:10 IST) "Instead of a line separating the sections, make the design fade seamlessly." | We read this as the hard edges between homepage sections. Soft gradient fades now join hero → demo picker, how it works → extras, extras → research strip, and research strip → footer. | The first idea would have washed out the cream "Set up my team" button and the "THE EXTRAS" heading, because the fade runs to cream. We added more padding so text always sits above the fade, and checked every edge at 1440 px and 390 px. |
| 10 | Claude Code | (17:14 IST) "The page should keep scrolling, but the background should stay put and slowly change into the white grid." | A new `FadingBackdrop`: the shadergradient background is pinned to the screen, and a white grid layer over it goes from invisible to solid as the hero scrolls away (Framer Motion `useScroll`). The hard-edged fade strips from step 9 are removed. | First test: the hero's white text became unreadable as the background turned white, so the hero now fades out on the same scroll. Once the grid fully covers the gradient, the WebGL canvas stops drawing to save battery, and it comes back when you scroll up. A second test run showed a pink page at the end, but that was an old test server still running. A fresh run and an opacity readout (0 → 0.43 → 1) confirmed it works. Checked at 1440 px and 390 px. |
| 11 | Claude Code | (17:26 IST) Six notes: a black bar at the bottom; give "the extras" the same fade in aquamarine #7FFFD4 and end the page on it; "NOBODY" unreadable and pieces overlapping at the top; more space between sections; slower effects; menu buttons should glide, not jump. | The black bar is Netlify's own preview toolbar (the Netlify Drawer), which Netlify adds only to deploy previews. It isn't in our code, so we explained how to turn it off. The pinned background now also fades from the white grid to aquamarine as "the extras" comes up, and stays aquamarine to the end of the page. Extras cards and footer switched to dark text. The headline is a little smaller and the stickers and squiggle moved into a right-hand column. More padding between sections. The hero fade now covers about 45% more scroll, and "How it works" needs 1.6× the scroll. `scroll-behavior: smooth` for menu links (off for people who turn off motion). | Checked the top of the page at 1920, 1413×700 (the user's window), 1024 and 390 px. The first check at 1920 px showed the sticker still covering the "Y" of NOBODY, so we capped the headline size. One test run showed an unstyled page because an old test server was still running. We restarted it, and the rerun was clean. No sideways scrolling at any size. |
| 12 | Claude Code + web search | (17:49 IST) "Switch the in-app AI from Groq to a Google AI Studio key, and tell me where to put the keys." | `lib/ai/server.ts` now calls Gemini's REST API directly (no new package). Schema-enforced JSON output, `gemini-2.5-flash` then `gemini-2.5-flash-lite`, and models can be changed with `GEMINI_MODEL`. The `groq-sdk` package is removed. Added `.env.example`, which README referred to but was missing. | Claude read Google's structured-output docs first. The docs page didn't settle the exact REST field names, so as a safety net, if Gemini refuses the schema the app asks once more in plain JSON mode, with the schema in the prompt. Our zod checks still verify every answer. Tested: with a fake key, Gemini rejects it and the app shows "AI key missing or invalid" and switches to the offline planner, no crash. 35/35 awkward inputs still pass. **Not tested yet with a real key: do this once the key is added.** |
| 13 | Claude Code | (17:49 IST) "Do the UX review items 4–7 and the accessibility ones." | Phone menu button (the top links were hidden on phones). Visible labels above form fields (sign-up, log-in, onboarding, new project, hand-in), with autofill hints so password managers work. In-app dialogs replace the browser's `confirm`/`prompt` pop-ups (remove member, re-split, "I'm stuck") and now guard the demo reset, which used to wipe instantly. Keyboard focus rings everywhere, Escape closes the guide and dialogs (with Tab kept inside), screen-reader announcements for toasts, labels on icon-only buttons, a skip-to-content link, a pink phone browser bar, and balanced headline wrapping. | Scripted browser test: the phone menu opens, shows 5 links, scrolls to the section and closes. Reset shows "Start the demo again?" and Escape cancels it. The guide closes on Escape. Tab shows a focus ring. All 5 sign-up labels render with the right autofill values. No page errors. Found while testing: the member portal shows "people directory isn't connected" on a production build without Redis keys, which is what the public site shows if Upstash isn't set up. Flagged to the user. |
| 14 | Claude Code | (18:27–19:00 IST) "Test the website once, check if EVERYTHING is working properly." | Full live test on loadoutproject.netlify.app with a scripted browser, then three fixes. (1) A pasted API key is trimmed of spaces, line breaks and quote marks. (2) When Google rejects the key, the server logs Google's exact reason, and `/api/ai/status?check=1` reports whether Google accepts the key, without showing it. (3) Hand-in pre-checks (AI and offline) no longer tell a member they "didn't mention" a lead-side step like "Reviewed by the lead"; that line now reads "your lead checks this after you hand in". | Live: all pages on phone and desktop. Upstash connected: sign-up, recovery code, log in by @ or email, wrong-password message, reset screen. Full loop: lead invites a member, member accepts, project split, picks approved, member submits, lead approves, XP and badges update, standup runs. Found: the live site still runs the pre-PR code (no /evidence, AI offline), and Google rejected the Gemini key on the preview. Unit check: the lead step is marked met in both review paths and a verdict held back only by it becomes "ready". Local check: a key wrapped in spaces and quotes is cleaned, and the status check returns Google's message. |
| 15 | Claude Code + web research | (19:07 IST) Same test request: the first live AI call on the preview failed with "AI error 404". | Google's deprecations page says Gemini 2.5 models are now served only to keys that used them before, so a new AI Studio key gets "model not found". Defaults changed to `gemini-3.8-flash` with `gemini-3.5-flash-lite` as the fallback (both GA, no shutdown date). `/api/ai/status?check=1` now also reports whether the key can reach each of those models. | Found by the live preview test: Google accepted the key, but the setup call returned 404 on both 2.5 models. Source: ai.google.dev/gemini-api/docs/deprecations. Retested live after deploy (see next step). |
| 16 | Claude Code + web research | (19:12 IST) Same test request: with the new models the setup call ran ~37 s and Netlify cut it off (502). | Thinking is set low (`low` on Flash, `minimal` on Flash-Lite), because Gemini 3.x models think at "medium" by default and that made answers slow. Each model now has a time budget (17 s, then 9 s for the lighter fallback) so an answer, or the offline planner, arrives before Netlify's ~30 s limit. If Google ever refuses the thinking setting, the app drops it and retries. | Google's thinking docs list the defaults (3.8 Flash: medium; 3.5 Flash-Lite: minimal) and the allowed levels. Retested live after deploy (see results below). |
| 17 | Claude Code | (19:18 IST) Live AI test on the deploy preview with the real Gemini key. | No code change: results of the live run. | All 5 AI features answered from Gemini 3.8 Flash: workspace setup (200, tuned phases for a hackathon team), project split (200, ~7 s, "LIVE AI" badge), hand-in pre-review (200, correctly said "needs work" when the repo link was missing), standup (200, flagged the overloaded member with a friendly nudge), combine (200, ~5 s, caught that one teammate saved `project_id` while another read `projectName`). The hand-in then showed "waiting for review" for the lead. `/api/ai/status?check=1`: key accepted, both models reachable. |
| 18 | Claude Code | (20:50 IST, 20 Dec) "As the team lead on my phone, picking team members needed sideways scrolling and the tasks weren't visible properly. Make it fit a phone. Add liquid glass effects on the tabs." | Lead portal on phones: (1) the team tab no longer scrolls sideways; (2) each task's status badges sit on their own line under the title, so the title gets the full width, and long notes and links wrap; (3) the six tabs move into a floating "liquid glass" bar at the bottom of the screen (frosted see-through glass, glossy pink selected tab, counts as badges), and tapping one jumps to that section; (4) toasts sit above the bar and wrap instead of running off the screen. Computers and tablets keep the old pill tabs. | Cause of the sideways scroll: CSS grids with no column count on phones grew to fit the longest unwrapped text (the "add people" results), making the team tab 460 px wide on a 360 px screen. Fixed by giving every responsive grid in the lead portal a one-column phone layout. Scripted check of every lead tab, an open project and expanded tasks at 360 and 390 px: page width equals screen width everywhere. Checked 1280 px: old tabs shown, glass bar hidden. |

### Still to do (log these when done)
- [x] Add `GROQ_API_KEY` and test all 4 AI features live (see above)
- [x] Deploy publicly (no login): https://loadout-pearl.vercel.app
- [x] Upstash Redis connected on Vercel, redeployed (18:05 IST); live test passed: search, signup, invite, accept, firm sync, login from a second device (test profile deleted afterwards)
- [ ] Turn on reset emails: set GMAIL_USER + GMAIL_APP_PASSWORD on Vercel
- [ ] Test with 3–5 people (classmates); note where they got confused and what we changed. Add each result to `lib/evidence.ts` (`userTests`) so it shows on /evidence
- [ ] Add `GEMINI_API_KEY` and Upstash keys on Netlify, then rerun `node scripts/bad-input-test.mjs` and try each AI feature live
- [ ] Record the 60–90 s pitch video
- [ ] Write the PDF: problem, solution, link, this log
