// Two fictional sample workspaces. The site no longer loads them; scripts/sample-cases.ts
// uses them to reproduce the numbers on the evidence page. All people and firms are made up.

import { planProject, uid } from "./engine";
import type { Member, Project, Submission, Task, TaskStatus, Workspace, WorkspaceConfig } from "./types";

type Draft = {
  key: string;
  phase: string;
  title: string;
  description: string;
  skills: [string, number][];
  hours: number;
  deps?: string[];
  dod: string[];
};

function buildTasks(projectId: string, drafts: Draft[]): Task[] {
  const ids = new Map(drafts.map((d) => [d.key, `${projectId}-${d.key}`]));
  return drafts.map((d) => ({
    id: ids.get(d.key)!,
    projectId,
    phase: d.phase,
    title: d.title,
    description: d.description,
    requiredSkills: d.skills.map(([name, level]) => ({ name, level })),
    estimateHours: d.hours,
    dependsOn: (d.deps ?? []).map((k) => ids.get(k)!).filter(Boolean),
    definitionOfDone: d.dod,
    assigneeId: null,
    suggestions: [],
    approved: false,
    status: "todo" as TaskStatus,
    dueInDays: 7,
  }));
}

function finish(
  ws: Workspace,
  project: Project,
  drafts: Draft[],
  status: Record<string, TaskStatus>,
  overrides: Record<string, string> = {},
) {
  let tasks = buildTasks(project.id, drafts);
  tasks = planProject(ws, project, tasks).map((t) => {
    const key = t.id.split("-").pop()!;
    const st = status[key] ?? "todo";
    return {
      ...t,
      assigneeId: overrides[key] ?? t.assigneeId,
      approved: true,
      status: st,
    };
  });
  ws.tasks.push(...tasks);
  return tasks;
}

const studentConfig: WorkspaceConfig = {
  vocabulary: { project: "Project", task: "Task", member: "Teammate", admin: "Team lead" },
  phases: ["Plan", "Design", "Build", "Test", "Present"],
  skillLibrary: ["React", "Node", "Database", "UI/UX", "Figma", "Testing", "Docs", "Python", "Presentation", "Research"],
  workflowStages: ["To do", "Doing", "Submitted", "Approved"],
  overloadThreshold: 100,
  tips: [
    "Exam weeks are counted as reduced hours automatically.",
    "The Contribution Ledger can back up your project grading.",
  ],
  summary: "Set up for a 5-person student software team: short phases, simple words, exam-aware hours.",
};

const firmConfig: WorkspaceConfig = {
  vocabulary: { project: "Client project", task: "Ticket", member: "Engineer", admin: "Delivery lead" },
  phases: ["Discovery", "UI/UX", "Frontend", "Backend", "QA", "Deploy"],
  skillLibrary: ["React", "React Native", "Node", "PostgreSQL", "UI/UX", "Figma", "QA Automation", "DevOps", "Security", "Tech Writing"],
  workflowStages: ["Backlog", "In sprint", "Code review", "Client approval", "Done"],
  overloadThreshold: 110,
  tips: [
    "2-week sprints: tickets over 16h get split automatically.",
    "Added a Code review stage because you ship client software.",
    "Overload warning at 110%, from your policy.",
  ],
  summary: "Tuned for a 12-person IT studio running 2-week Agile sprints with code review and client sign-off.",
};

export function studentDemo(): Workspace {
  const members: Member[] = [
    { id: "aarav", name: "Aarav", role: "Team lead", emoji: "🧢", isAdmin: true, hoursPerWeek: 5, busyNote: "", learning: ["Node"], skills: [{ name: "Presentation", level: 4 }, { name: "Research", level: 4 }, { name: "Docs", level: 3 }] },
    { id: "riya", name: "Riya", role: "Frontend", emoji: "🎧", hoursPerWeek: 7, busyNote: "", learning: ["Node"], skills: [{ name: "React", level: 4 }, { name: "UI/UX", level: 3 }, { name: "Figma", level: 2 }] },
    { id: "arjun", name: "Arjun", role: "Backend", emoji: "🛹", hoursPerWeek: 4, busyNote: "physics exam on day 9", learning: [], skills: [{ name: "Node", level: 4 }, { name: "Database", level: 4 }, { name: "Python", level: 3 }] },
    { id: "meera", name: "Meera", role: "Design", emoji: "🎨", hoursPerWeek: 6, busyNote: "", learning: ["React"], skills: [{ name: "UI/UX", level: 5 }, { name: "Figma", level: 5 }, { name: "Presentation", level: 4 }] },
    { id: "kabir", name: "Kabir", role: "QA + docs", emoji: "🧃", hoursPerWeek: 6, busyNote: "", learning: ["React"], skills: [{ name: "Testing", level: 3 }, { name: "Docs", level: 4 }, { name: "Python", level: 3 }, { name: "React", level: 2 }] },
  ];
  const project: Project = {
    id: "canteen",
    title: "Canteen Pre-Order App",
    brief:
      "A web app where students pre-order canteen snacks before the break, pay at the counter, and skip the queue. Needs a menu, cart, order tracking and a staff screen.",
    deadlineDays: 21,
    createdAt: Date.now() - 6 * 864e5,
    stretchMode: true,
    breakdownSource: "seed",
  };
  const ws: Workspace = {
    id: "demo-student",
    mode: "student",
    name: "Byte Squad",
    student: { teamName: "Byte Squad", institution: "Demo High School", projectType: "School project" },
    config: studentConfig,
    configSource: "seed",
    members,
    projects: [project],
    tasks: [],
    submissions: [],
    swaps: [],
    activity: [],
  };
  const drafts: Draft[] = [
    { key: "a", phase: "Plan", title: "Survey 20 students on queue pain", description: "Short Google-Form-style survey: wait times, favourite items, would they pre-order.", skills: [["Research", 3]], hours: 3, dod: ["At least 20 responses", "3 key findings written up", "Chart of average wait time"] },
    { key: "b", phase: "Design", title: "Wireframes: menu, cart, tracking", description: "Low-fi wireframes for the 3 student screens and 1 staff screen.", skills: [["Figma", 4], ["UI/UX", 4]], hours: 5, deps: ["a"], dod: ["4 screens wireframed", "Tap flow from menu to order placed", "Feedback from 2 classmates noted"] },
    { key: "c", phase: "Design", title: "Visual style + components", description: "Colours, type, buttons and cards ready for the build.", skills: [["UI/UX", 4], ["Figma", 3]], hours: 4, deps: ["b"], dod: ["Colour + type tokens listed", "Button, card, input components", "Contrast checked"] },
    { key: "d", phase: "Build", title: "Menu + cart screens", description: "React screens for browsing the menu and building a cart.", skills: [["React", 3]], hours: 7, deps: ["c"], dod: ["Menu loads from data file", "Add/remove items in cart", "Works on a phone screen"] },
    { key: "e", phase: "Build", title: "Orders API + database", description: "Endpoints to place and update orders, stored in a simple database.", skills: [["Node", 3], ["Database", 3]], hours: 8, deps: ["a"], dod: ["POST /orders and PATCH /orders/:id", "Orders saved and listed", "Errors return clear messages"] },
    { key: "f", phase: "Build", title: "Staff screen: live order queue", description: "Screen for canteen staff to see and mark orders ready.", skills: [["React", 3], ["Node", 2]], hours: 6, deps: ["d", "e"], dod: ["Shows new orders without refresh", "Mark as ready", "Sorted by pickup time"] },
    { key: "g", phase: "Test", title: "Test plan + bug bash", description: "Write test cases and run a bug bash with 5 classmates.", skills: [["Testing", 3]], hours: 4, deps: ["f"], dod: ["15+ test cases", "Bugs logged with steps", "Retest after fixes"] },
    { key: "h", phase: "Present", title: "Pitch deck + demo script", description: "Slides and a 3-minute demo script for the class presentation.", skills: [["Presentation", 4], ["Docs", 3]], hours: 4, deps: ["g"], dod: ["8 slides max", "Problem → solution → demo → impact", "Timed under 3 min"] },
  ];
  // Arjun was assigned extra work by hand earlier: the radar should catch it.
  const tasks = finish(
    ws,
    project,
    drafts,
    { a: "approved", b: "approved", c: "submitted", d: "doing", e: "doing", f: "todo", g: "todo", h: "todo" },
    { f: "arjun" },
  );

  const t = (k: string) => tasks.find((x) => x.id.endsWith(`-${k}`))!;
  const subs: Submission[] = [
    { id: uid(), taskId: t("a").id, memberId: t("a").assigneeId!, content: "23 responses. Avg wait 11 min. 74% would pre-order. Top items: samosa, cold coffee, sandwich.", link: "", createdAt: Date.now() - 5 * 864e5, review: { verdict: "ready", summary: "All three checklist items are covered.", checklist: [{ item: "At least 20 responses", met: true, note: "23 responses" }, { item: "3 key findings written up", met: true, note: "wait time, demand, top items" }, { item: "Chart of average wait time", met: true, note: "included" }], source: "offline" } },
    { id: uid(), taskId: t("b").id, memberId: t("b").assigneeId!, content: "Wireframes for menu, cart, tracking and staff queue. Flow tested with 2 classmates; moved the cart button to the bottom.", link: "https://example.com/wireframes", createdAt: Date.now() - 3 * 864e5, review: { verdict: "ready", summary: "Covers every screen and includes feedback.", checklist: [{ item: "4 screens wireframed", met: true, note: "" }, { item: "Tap flow from menu to order placed", met: true, note: "" }, { item: "Feedback from 2 classmates noted", met: true, note: "cart button moved" }], source: "offline" } },
    { id: uid(), taskId: t("c").id, memberId: t("c").assigneeId!, content: "Tokens: pink #E4137B, white, turquoise accent. Inter for body. Buttons, cards and inputs done in Figma.", link: "https://example.com/styles", createdAt: Date.now() - 1 * 864e5, review: { verdict: "needs_work", summary: "Nice system, but contrast hasn't been checked yet.", checklist: [{ item: "Colour + type tokens listed", met: true, note: "" }, { item: "Button, card, input components", met: true, note: "" }, { item: "Contrast checked", met: false, note: "no mention of a contrast check" }], source: "offline" } },
  ];
  ws.submissions = subs;
  // swaps are sorted out between teammates; the lead only sees what happened
  const g = t("g"), h = t("h");
  ws.swaps = [
    { id: uid(), taskId: t("f").id, fromId: "arjun", toId: "riya", reason: "Physics exam on day 9, I can't do the staff screen too 😵", status: "pending", peer: true, createdAt: Date.now() - 2 * 36e5 },
    ...(g.assigneeId && h.assigneeId && g.assigneeId !== h.assigneeId
      ? [{ id: uid(), taskId: g.id, fromId: h.assigneeId, toId: g.assigneeId, backTaskId: h.id, reason: "I'd rather present than test, happy to trade", status: "done" as const, peer: true, createdAt: Date.now() - 30 * 36e5, respondedAt: Date.now() - 28 * 36e5 }]
      : []),
  ];
  ws.activity = [
    { id: uid(), at: Date.now() - 6 * 864e5, text: "Workspace set up for a student team" },
    { id: uid(), at: Date.now() - 6 * 864e5, text: "AI broke the Canteen app into 8 tasks" },
    { id: uid(), at: Date.now() - 2 * 36e5, text: "🔁 Arjun asked Riya to take the staff screen (waiting for Riya)" },
  ];
  return ws;
}

export function firmDemo(): Workspace {
  const members: Member[] = [
    { id: "nadia", name: "Nadia", role: "Delivery lead", emoji: "🪐", isAdmin: true, hoursPerWeek: 10, busyNote: "", learning: [], skills: [{ name: "Tech Writing", level: 4 }, { name: "UI/UX", level: 3 }] },
    { id: "dev", name: "Dev", role: "Senior frontend", emoji: "⚡", hoursPerWeek: 36, busyNote: "", learning: ["DevOps"], skills: [{ name: "React", level: 5 }, { name: "React Native", level: 4 }, { name: "UI/UX", level: 3 }] },
    { id: "sana", name: "Sana", role: "Backend", emoji: "🧊", hoursPerWeek: 36, busyNote: "", learning: ["Security"], skills: [{ name: "Node", level: 5 }, { name: "PostgreSQL", level: 4 }, { name: "Security", level: 2 }] },
    { id: "omar", name: "Omar", role: "Product designer", emoji: "🌀", hoursPerWeek: 32, busyNote: "leave on days 15–17", learning: ["React"], skills: [{ name: "Figma", level: 5 }, { name: "UI/UX", level: 5 }] },
    { id: "lin", name: "Lin", role: "QA engineer", emoji: "🔍", hoursPerWeek: 36, busyNote: "", learning: ["DevOps"], skills: [{ name: "QA Automation", level: 4 }, { name: "Node", level: 2 }] },
    { id: "theo", name: "Theo", role: "Junior full-stack", emoji: "🌱", hoursPerWeek: 36, busyNote: "", learning: ["Node", "PostgreSQL"], skills: [{ name: "React", level: 3 }, { name: "Node", level: 2 }, { name: "DevOps", level: 3 }] },
  ];
  const project: Project = {
    id: "clinic",
    title: "CareWell clinic booking app",
    brief:
      "Mobile-friendly booking app for a (fictional) clinic chain: patients pick a doctor and slot, get reminders; reception sees the day's schedule.",
    deadlineDays: 28,
    createdAt: Date.now() - 4 * 864e5,
    stretchMode: true,
    breakdownSource: "seed",
  };
  const ws: Workspace = {
    id: "demo-firm",
    mode: "firm",
    name: "Nimbus Labs",
    firm: {
      firmName: "Nimbus Labs",
      industry: "IT services / software studio",
      size: "12 people",
      location: "Mumbai, IST",
      whatWeDo: "We design and build web and mobile apps for small healthcare and retail businesses.",
      services: "Web apps, mobile apps, UI/UX, maintenance",
      method: "Agile sprints",
      sprintLength: "2 weeks",
      workingDays: "Mon–Fri, 10am–7pm",
      departments: "Design, Engineering, QA",
      approvalStages: "Code review, client approval",
      maxWeeklyHours: 40,
      overloadThreshold: 110,
    },
    config: firmConfig,
    configSource: "seed",
    members,
    projects: [project],
    tasks: [],
    submissions: [],
    swaps: [],
    activity: [{ id: uid(), at: Date.now() - 4 * 864e5, text: "Workspace tuned from the Nimbus Labs firm profile" }],
  };
  const drafts: Draft[] = [
    { key: "a", phase: "Discovery", title: "Requirements + booking rules", description: "Confirm slot rules, cancellations, reminder timing with the client.", skills: [["Tech Writing", 3]], hours: 8, dod: ["Signed-off requirements doc", "Edge cases listed", "Open questions resolved"] },
    { key: "b", phase: "UI/UX", title: "Patient + reception flows in Figma", description: "Hi-fi flows for booking, rescheduling and the reception day view.", skills: [["Figma", 4], ["UI/UX", 4]], hours: 20, deps: ["a"], dod: ["All flows prototyped", "Client feedback round done", "Accessible contrast"] },
    { key: "c", phase: "Backend", title: "Slots + bookings API", description: "Availability engine and booking endpoints with conflict checks.", skills: [["Node", 4], ["PostgreSQL", 3]], hours: 28, deps: ["a"], dod: ["No double bookings under load", "OpenAPI spec published", "Unit tests > 80%"] },
    { key: "d", phase: "Frontend", title: "Patient booking web app", description: "Responsive React app for search, booking and reschedule.", skills: [["React", 4]], hours: 30, deps: ["b", "c"], dod: ["Booking in < 4 taps", "Works offline-tolerant", "Matches Figma"] },
    { key: "e", phase: "Frontend", title: "Reception day dashboard", description: "Live day schedule with check-in.", skills: [["React", 3]], hours: 16, deps: ["b", "c"], dod: ["Live updates", "Check-in in one click", "Printable day sheet"] },
    { key: "f", phase: "Backend", title: "SMS/email reminders", description: "Reminder jobs 24h and 2h before appointments.", skills: [["Node", 3]], hours: 10, deps: ["c"], dod: ["Jobs retry on failure", "Opt-out respected", "Templates approved by client"] },
    { key: "g", phase: "QA", title: "E2E test suite", description: "Automated tests for booking, reschedule, cancel.", skills: [["QA Automation", 4]], hours: 18, deps: ["d", "e"], dod: ["Critical paths automated", "Runs in CI", "Bug report shared"] },
    { key: "h", phase: "Deploy", title: "Staging + production deploy", description: "Pipelines, environments and monitoring.", skills: [["DevOps", 3]], hours: 10, deps: ["g"], dod: ["Staging live", "Rollback tested", "Uptime alerts on"] },
  ];
  finish(ws, project, drafts, { a: "approved", b: "doing", c: "doing" });
  return ws;
}

export const blankConfig = studentConfig;
