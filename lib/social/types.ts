// Shared (browser + server) shapes for the public @username directory.
import type { Review, Skill, TaskStatus } from "../types";

export type AccountType = "student" | "employee";

export interface PublicProfile {
  username: string; // a-z 0-9 _ . , 3-20 chars, unique
  accountType: AccountType; // students join many groups; employees belong to one firm at a time
  employer?: { teamId: string; teamName: string }; // employees only: the firm they're at
  displayName: string;
  emoji: string;
  role: string;
  skills: Skill[];
  hoursPerWeek: number;
  learning: string[];
  demo?: boolean; // built-in sample profile: accepts invites automatically
  createdAt: number;
}

export type InviteStatus = "pending" | "accepted" | "declined" | "removed";

export interface Invite {
  id: string;
  teamId: string;
  teamName: string;
  teamMode: "student" | "firm";
  fromName: string;
  fromEmoji: string;
  toUsername: string;
  status: InviteStatus;
  createdAt: number;
  respondedAt?: number;
}

/** What the admin's browser publishes so invited members can see their tasks on their own device. */
export interface TeamSnapshot {
  name: string;
  mode: "student" | "firm";
  members: { id: string; name: string; emoji: string; role: string; username?: string }[];
  projects: { id: string; title: string; createdAt?: number }[];
  tasks: {
    id: string;
    projectId: string;
    phase: string;
    title: string;
    description: string;
    estimateHours: number;
    dueInDays: number;
    status: TaskStatus;
    assigneeId: string | null;
    definitionOfDone: string[];
    adminNote?: string;
    kudos?: string[];
  }[];
  updatedAt: number;
}

export interface RemoteSubmission {
  id: string;
  taskId: string;
  username: string;
  content: string;
  link: string;
  review: Review | null;
  createdAt: number;
}

export interface MyTeam {
  invite: Invite;
  snapshot: TeamSnapshot | null;
  submissions: RemoteSubmission[];
  reactions: Record<string, Record<string, string>>; // taskId -> username -> emoji
  stuck: Record<string, { taskId: string; username: string; reason: string; at: number }>; // taskId -> flag
}

export const REACTIONS = ["🔥", "👏", "💯"] as const;

/** Member id used inside a team for someone who joined by @username. */
export const memberIdFor = (username: string) => `u_${username}`;
