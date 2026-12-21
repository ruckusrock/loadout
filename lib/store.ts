"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { planProject, suggestFor, horizonWeeks, openHours, uid } from "./engine";
import type { Skill } from "./types";
import type {
  IntegrationReport,
  Member,
  Project,
  Review,
  Submission,
  SwapRequest,
  Task,
  Workspace,
} from "./types";

/** What the lead fills in when adding a task by hand. */
export interface NewTask {
  title: string;
  description?: string;
  phase: string;
  skill?: Skill | null;
  estimateHours: number;
  assigneeId?: string | null; // empty = let Loadout pick the best fit
}

type Viewer = { kind: "admin" } | { kind: "member"; memberId: string };

interface State {
  workspaces: Workspace[];
  activeId: string | null;
  viewer: Viewer;
  hydrated: boolean;

  ws: () => Workspace | undefined;
  addWorkspace: (w: Workspace) => void;
  setActive: (id: string) => void;
  setViewer: (v: Viewer) => void;

  update: (fn: (w: Workspace) => Workspace) => void;
  log: (text: string) => void;

  addProject: (p: Project, tasks: Task[], source: "ai" | "offline") => void;
  assign: (taskId: string, memberId: string) => void;
  deleteProject: (projectId: string) => void;
  addTask: (projectId: string, input: NewTask) => string;
  deleteTask: (taskId: string) => void;
  approveAll: (projectId: string) => void;
  approveTask: (taskId: string) => void;
  toggleStretch: (projectId: string) => void;
  resplit: (projectId: string, tasks: Task[], source: "ai" | "offline") => void;
  addKudos: (taskId: string, emoji: string) => void;
  setStatus: (taskId: string, status: Task["status"]) => void;
  submit: (taskId: string, memberId: string, content: string, link: string, review: Review | null) => void;
  adminDecision: (taskId: string, approve: boolean, note: string) => void;
  requestSwap: (taskId: string, fromId: string, reason: string) => void;
  resolveSwap: (swapId: string, toId: string | null) => void;
  applyPeerSwap: (s: SwapRequest, line: string) => void;
  setReport: (projectId: string, report: IntegrationReport) => void;
  upsertMember: (m: Member) => void;
  removeMember: (id: string) => void;
  removeWorkspace: (id: string) => void;
  ensureShareId: () => string;
  addRemoteSubmission: (sub: Submission) => void;
}

const mapWs = (s: State, fn: (w: Workspace) => Workspace) =>
  s.workspaces.map((w) => (w.id === s.activeId ? fn(w) : w));

const entry = (text: string) => ({ id: uid(), at: Date.now(), text });

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      workspaces: [],
      activeId: null,
      viewer: { kind: "admin" },
      hydrated: false,

      ws: () => get().workspaces.find((w) => w.id === get().activeId),

      addWorkspace: (w) => set((s) => ({ workspaces: [...s.workspaces.filter((x) => x.id !== w.id), w], activeId: w.id, viewer: { kind: "admin" } })),
      setActive: (id) => set({ activeId: id }),
      setViewer: (v) => set({ viewer: v }),

      update: (fn) => set((s) => ({ workspaces: mapWs(s, fn) })),
      log: (text) => get().update((w) => ({ ...w, activity: [entry(text), ...w.activity].slice(0, 40) })),

      addProject: (p, tasks, source) =>
        get().update((w) => {
          const project = { ...p, breakdownSource: source };
          const withProject = { ...w, projects: [...w.projects, project] };
          const planned = planProject(withProject, project, tasks);
          return {
            ...withProject,
            tasks: [...w.tasks, ...planned],
            activity: [entry(`${source === "ai" ? "AI" : "Offline planner"} broke "${p.title}" into ${tasks.length} tasks`), ...w.activity],
          };
        }),

      assign: (taskId, memberId) =>
        get().update((w) => ({
          ...w,
          tasks: w.tasks.map((t) => (t.id === taskId ? { ...t, assigneeId: memberId } : t)),
        })),

      deleteProject: (projectId) =>
        get().update((w) => {
          const project = w.projects.find((p) => p.id === projectId);
          if (!project) return w;
          const gone = new Set(w.tasks.filter((t) => t.projectId === projectId).map((t) => t.id));
          return {
            ...w,
            projects: w.projects.filter((p) => p.id !== projectId),
            tasks: w.tasks.filter((t) => !gone.has(t.id)),
            submissions: w.submissions.filter((s) => !gone.has(s.taskId)),
            swaps: w.swaps.filter((s) => !gone.has(s.taskId) && !(s.backTaskId && gone.has(s.backTaskId))),
            activity: [entry(`Deleted "${project.title}" and its ${gone.size} task${gone.size === 1 ? "" : "s"}`), ...w.activity],
          };
        }),

      addTask: (projectId, input) => {
        const id = `${projectId}-${uid()}`;
        get().update((w) => {
          const project = w.projects.find((p) => p.id === projectId);
          if (!project) return w;
          const base: Task = {
            id,
            projectId,
            phase: input.phase,
            title: input.title,
            description: input.description?.trim() || "Added by the lead.",
            requiredSkills: input.skill ? [input.skill] : [],
            estimateHours: input.estimateHours,
            dependsOn: [],
            definitionOfDone: [`"${input.title}" is finished and handed in`],
            assigneeId: null,
            suggestions: [],
            approved: false,
            status: "todo",
            dueInDays: project.deadlineDays,
          };
          const load: Record<string, number> = {};
          w.members.forEach((m) => (load[m.id] = openHours(w, m.id)));
          const suggestions = suggestFor(base, w.members, load, horizonWeeks(w), w.config.overloadThreshold || 100, project.stretchMode);
          const chosen = input.assigneeId && w.members.some((m) => m.id === input.assigneeId) ? input.assigneeId : null;
          const task: Task = {
            ...base,
            suggestions,
            assigneeId: chosen ?? suggestions[0]?.memberId ?? null,
            // the lead picked this person on purpose, so it goes straight to their list
            approved: !!chosen,
          };
          const who = w.members.find((m) => m.id === task.assigneeId)?.name;
          return { ...w, tasks: [...w.tasks, task], activity: [entry(`Added "${task.title}" to "${project.title}"${who ? ` for ${who}` : ""}`), ...w.activity] };
        });
        return id;
      },

      deleteTask: (taskId) =>
        get().update((w) => {
          const t = w.tasks.find((x) => x.id === taskId);
          if (!t) return w;
          return {
            ...w,
            tasks: w.tasks.filter((x) => x.id !== taskId).map((x) => (x.dependsOn.includes(taskId) ? { ...x, dependsOn: x.dependsOn.filter((d) => d !== taskId) } : x)),
            submissions: w.submissions.filter((s) => s.taskId !== taskId),
            swaps: w.swaps.filter((s) => s.taskId !== taskId && s.backTaskId !== taskId),
            activity: [entry(`Deleted task "${t.title}"`), ...w.activity],
          };
        }),

      approveTask: (taskId) =>
        get().update((w) => ({ ...w, tasks: w.tasks.map((t) => (t.id === taskId ? { ...t, approved: true } : t)) })),

      approveAll: (projectId) =>
        get().update((w) => ({
          ...w,
          tasks: w.tasks.map((t) => (t.projectId === projectId && t.assigneeId ? { ...t, approved: true } : t)),
          activity: [entry("Assignments approved and sent to to-do lists"), ...w.activity],
        })),

      // swap the project's draft (unapproved) tasks for a fresh AI split; approved work stays
      resplit: (projectId, fresh, source) =>
        get().update((w) => {
          const project = w.projects.find((p) => p.id === projectId);
          if (!project) return w;
          const rest = w.tasks.filter((t) => !(t.projectId === projectId && !t.approved));
          const planned = planProject({ ...w, tasks: rest }, project, fresh);
          return {
            ...w,
            projects: w.projects.map((p) => (p.id === projectId ? { ...p, breakdownSource: source } : p)),
            tasks: [...rest, ...planned],
            activity: [entry(`${source === "ai" ? "AI" : "Offline planner"} re-split "${project.title}" into ${fresh.length} new draft tasks`), ...w.activity],
          };
        }),

      addKudos: (taskId, emoji) =>
        get().update((w) => {
          const t = w.tasks.find((x) => x.id === taskId);
          const m = w.members.find((x) => x.id === t?.assigneeId);
          return {
            ...w,
            tasks: w.tasks.map((x) => (x.id === taskId ? { ...x, kudos: [...(x.kudos ?? []), emoji].slice(-8) } : x)),
            activity: [entry(`Sent ${emoji} kudos to ${m?.name ?? "someone"} for "${t?.title}"`), ...w.activity],
          };
        }),

      toggleStretch: (projectId) =>
        get().update((w) => {
          const projects = w.projects.map((p) => (p.id === projectId ? { ...p, stretchMode: !p.stretchMode } : p));
          const project = projects.find((p) => p.id === projectId)!;
          // re-plan only tasks that aren't locked in yet
          const open = w.tasks.filter((t) => t.projectId === projectId && !t.approved);
          if (!open.length) return { ...w, projects };
          const rest = w.tasks.filter((t) => !(t.projectId === projectId && !t.approved));
          const replanned = planProject({ ...w, projects, tasks: rest }, project, open);
          return { ...w, projects, tasks: [...rest, ...replanned] };
        }),

      setStatus: (taskId, status) =>
        get().update((w) => ({ ...w, tasks: w.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)) })),

      submit: (taskId, memberId, content, link, review) =>
        get().update((w) => {
          const t = w.tasks.find((x) => x.id === taskId);
          const m = w.members.find((x) => x.id === memberId);
          return {
            ...w,
            submissions: [
              ...w.submissions.filter((s) => s.taskId !== taskId),
              { id: uid(), taskId, memberId, content, link, createdAt: Date.now(), review },
            ],
            tasks: w.tasks.map((x) => (x.id === taskId ? { ...x, status: "submitted" } : x)),
            activity: [entry(`${m?.name} submitted "${t?.title}"`), ...w.activity],
          };
        }),

      adminDecision: (taskId, approve, note) =>
        get().update((w) => {
          const t = w.tasks.find((x) => x.id === taskId);
          return {
            ...w,
            tasks: w.tasks.map((x) => (x.id === taskId ? { ...x, status: approve ? "approved" : "changes" } : x)),
            submissions: w.submissions.map((s) => (s.taskId === taskId ? { ...s, adminNote: note } : s)),
            activity: [entry(`${approve ? "Approved" : "Sent back"} "${t?.title}"`), ...w.activity],
          };
        }),

      requestSwap: (taskId, fromId, reason) =>
        get().update((w) => ({
          ...w,
          swaps: [...w.swaps, { id: uid(), taskId, fromId, reason, status: "open", createdAt: Date.now() }],
          activity: [entry(`${w.members.find((m) => m.id === fromId)?.name} asked for a swap`), ...w.activity],
        })),

      resolveSwap: (swapId, toId) =>
        get().update((w) => {
          const sw = w.swaps.find((s) => s.id === swapId)!;
          const to = w.members.find((m) => m.id === toId);
          return {
            ...w,
            swaps: w.swaps.map((s) => (s.id === swapId ? { ...s, status: toId ? "done" : "declined", toId: toId ?? undefined } : s)),
            tasks: toId ? w.tasks.map((t) => (t.id === sw.taskId ? { ...t, assigneeId: toId } : t)) : w.tasks,
            activity: [entry(toId ? `Swap done: moved to ${to?.name}` : "Swap declined"), ...w.activity],
          };
        }),

      // teammates agreed a swap on their own devices: move the task(s) here and tell the lead
      applyPeerSwap: (sw, line) =>
        get().update((w) => {
          if (w.swaps.some((x) => x.id === sw.id)) return w;
          return {
            ...w,
            swaps: [...w.swaps, sw],
            tasks:
              sw.status === "done" && sw.toId
                ? w.tasks.map((t) =>
                    t.id === sw.taskId && t.assigneeId === sw.fromId ? { ...t, assigneeId: sw.toId! } : sw.backTaskId && t.id === sw.backTaskId && t.assigneeId === sw.toId ? { ...t, assigneeId: sw.fromId } : t,
                  )
                : w.tasks,
            activity: [entry(line), ...w.activity],
          };
        }),

      setReport: (projectId, report) =>
        get().update((w) => ({
          ...w,
          projects: w.projects.map((p) => (p.id === projectId ? { ...p, report } : p)),
          activity: [entry(`Integration report generated (${report.readiness}% ready)`), ...w.activity],
        })),

      upsertMember: (m) =>
        get().update((w) => ({
          ...w,
          members: w.members.some((x) => x.id === m.id) ? w.members.map((x) => (x.id === m.id ? m : x)) : [...w.members, m],
        })),
      ensureShareId: () => {
        const existing = get().ws()?.shareId;
        if (existing) return existing;
        const id = `t${uid()}${uid()}`;
        get().update((w) => ({ ...w, shareId: id }));
        return id;
      },
      addRemoteSubmission: (sub) =>
        get().update((w) => {
          if (w.submissions.some((s) => s.id === sub.id)) return w;
          const t = w.tasks.find((x) => x.id === sub.taskId);
          const m = w.members.find((x) => x.id === sub.memberId);
          if (!t || !m) return w;
          return {
            ...w,
            submissions: [...w.submissions.filter((s) => s.taskId !== sub.taskId), sub],
            tasks: w.tasks.map((x) => (x.id === sub.taskId ? { ...x, status: "submitted" } : x)),
            activity: [entry(`${m.name} submitted "${t.title}" from their own device`), ...w.activity],
          };
        }),
      removeWorkspace: (id) =>
        set((s) => {
          const workspaces = s.workspaces.filter((w) => w.id !== id);
          return { workspaces, activeId: s.activeId === id ? (workspaces[0]?.id ?? null) : s.activeId };
        }),
      removeMember: (id) =>
        get().update((w) => ({
          ...w,
          members: w.members.filter((m) => m.id !== id),
          tasks: w.tasks.map((t) => (t.assigneeId === id ? { ...t, assigneeId: null, approved: false } : t)),
        })),
    }),
    {
      name: "loadout-v1",
      partialize: (s) => ({ workspaces: s.workspaces, activeId: s.activeId, viewer: s.viewer }),
    },
  ),
);

/** Best alternative owners for a swap (everyone except the person asking). */
export function swapOptions(w: Workspace, taskId: string, fromId: string) {
  const t = w.tasks.find((x) => x.id === taskId);
  if (!t) return [];
  const p = w.projects.find((x) => x.id === t.projectId);
  const load: Record<string, number> = {};
  w.members.forEach((m) => (load[m.id] = openHours(w, m.id)));
  return suggestFor(t, w.members, load, horizonWeeks(w), w.config.overloadThreshold, !!p?.stretchMode, [fromId]);
}

/** True once saved data has been loaded from localStorage. */
export function useHydrated() {
  return useSyncExternalStore(
    (cb) => useStore.persist.onFinishHydration(cb),
    () => useStore.persist.hasHydrated(),
    () => false,
  );
}
