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
  leadUsername?: string; // the lead's @username: the lead can swap tasks with members like anyone else
  name: string;
  mode: "student" | "firm";
  members: { id: string; name: string; emoji: string; role: string; username?: string; hoursPerWeek?: number }[];
  weeks?: number; // planning window, so members can see how full someone's plate is
  limit?: number; // overload line in percent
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

export type PeerSwapStatus = "pending" | "accepted" | "declined" | "cancelled";

/** One teammate asks another to take a task, optionally trading one back. The lead is only told. */
export interface PeerSwap {
  id: string;
  teamId: string;
  teamName: string;
  fromUsername: string;
  fromName: string;
  fromEmoji: string;
  toUsername: string;
  toName: string;
  toEmoji: string;
  taskId: string;
  taskTitle: string;
  backTaskId?: string; // a trade: the requester takes this one in return
  backTitle?: string;
  reason: string;
  overload?: string; // e.g. "Ben goes to 130%", worked out when the request was sent
  status: PeerSwapStatus;
  createdAt: number;
  respondedAt?: number;
  applied?: boolean; // the lead's workspace has taken the change in
}

/** One message in an "I'm stuck" chat between a member and their lead. */
export interface HelpMsg {
  from: "member" | "lead";
  text: string;
  at: number;
}

export interface MyTeam {
  invite: Invite;
  swaps: PeerSwap[]; // swaps this person sent or received in this team
  snapshot: TeamSnapshot | null;
  submissions: RemoteSubmission[];
  reactions: Record<string, Record<string, string>>; // taskId -> username -> emoji
  stuck: Record<string, { taskId: string; username: string; reason: string; at: number; thread?: HelpMsg[] }>; // taskId -> flag
}

export const REACTIONS = ["🔥", "👏", "💯"] as const;

/** Member id used inside a team for someone who joined by @username. */
export const memberIdFor = (username: string) => `u_${username}`;
