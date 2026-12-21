import { z } from "zod/v4";

export const USERNAME = /^[a-z0-9_.]{3,20}$/;

const key = z.string().min(20).max(100); // random device key, never shown to anyone
const username = z.string().regex(USERNAME, "3-20 characters: lowercase letters, numbers, _ or .");
const shortText = (max: number) => z.string().trim().max(max);

const password = z.string().min(6, "password needs 6+ characters").max(72);
const email = z.string().trim().toLowerCase().max(100).pipe(z.email("enter a valid email, like you@gmail.com"));
const loginId = z.string().trim().min(3, "enter your @username or email").max(100);

export const ProfileInput = z.object({
  key,
  password: password.optional(), // required when signing up
  email: email.optional(), // required when signing up; private, never in the directory
  profile: z.object({
    username,
    accountType: z.enum(["student", "employee"]).default("student"),
    displayName: shortText(30).min(1, "add a display name"),
    emoji: shortText(4).default("🙂"),
    role: shortText(40).default(""),
    skills: z
      .array(z.object({ name: shortText(24).min(1), level: z.number().int().min(1).max(5) }))
      .min(1, "add at least one skill")
      .max(8),
    hoursPerWeek: z.number().min(1).max(60),
    learning: z.array(shortText(24)).max(5).default([]),
  }),
});

export const DeleteProfileInput = z.object({ key, username });

export const LoginInput = z.object({ key, id: loginId, password });

export const ForgotInput = z.object({ id: loginId });
export const ResetInput = z.object({ key, id: loginId, code: z.string().trim().min(6).max(30), password });
export const EmailInput = z.object({ key, username, email, password: z.string().max(72).optional() });
export const PasswordInput = z.object({ key, username, password, current: z.string().max(72).optional() });
export const RecoveryInput = z.object({ key, username, password: z.string().max(72) });

export const InviteInput = z.object({
  key,
  teamId: z.string().min(6).max(40),
  teamName: shortText(60).min(1),
  teamMode: z.enum(["student", "firm"]),
  fromName: shortText(40).min(1),
  fromEmoji: shortText(4).default("🧢"),
  toUsername: username,
});

const leadWorkspace = z
  .object({ id: z.string().min(1).max(60), name: z.string().max(80), mode: z.enum(["student", "firm"]), shareId: z.string().min(6).max(40).optional() })
  .passthrough();
export const LeadSaveInput = z.object({ key, username, workspace: leadWorkspace });
export const LeadDeleteInput = z.object({
  key,
  username: username.optional(),
  id: z.string().min(1).max(60),
  shareId: z.string().min(6).max(40).optional(),
});
export const LeadRestoreInput = z.object({ key, username, id: z.string().min(1).max(60) });

export const RespondInput = z.object({ key, username, inviteId: z.string().min(4).max(40), accept: z.boolean() });

export const MeInput = z.object({ key, username });

export const RemoveMemberInput = z.object({ key, teamId: z.string().min(6).max(40), username });

export const SearchInput = z.object({ q: z.string().max(40).default(""), mode: z.enum(["student", "firm"]).optional() });

const status = z.enum(["todo", "doing", "submitted", "changes", "approved"]);
export const TeamSyncInput = z.object({
  key,
  teamId: z.string().min(6).max(40),
  snapshot: z
    .object({
      name: shortText(60),
      mode: z.enum(["student", "firm"]),
      members: z
        .array(z.object({ id: z.string(), name: z.string(), emoji: z.string(), role: z.string(), username: z.string().optional(), hoursPerWeek: z.number().min(0).max(80).optional() }))
        .max(60),
      leadUsername: username.optional(),
      weeks: z.number().min(0).max(60).optional(),
      limit: z.number().min(50).max(300).optional(),
      projects: z.array(z.object({ id: z.string(), title: z.string(), createdAt: z.number().optional() })).max(40),
      tasks: z
        .array(
          z.object({
            id: z.string(),
            projectId: z.string(),
            phase: z.string(),
            title: z.string(),
            description: z.string(),
            estimateHours: z.number(),
            dueInDays: z.number(),
            status,
            assigneeId: z.string().nullable(),
            definitionOfDone: z.array(z.string()),
            adminNote: z.string().optional(),
            kudos: z.array(z.string().max(8)).max(8).optional(),
          }),
        )
        .max(300),
      updatedAt: z.number(),
    })
    .optional(),
  appliedSwaps: z.array(z.string().max(40)).max(200).optional(),
});

export const SubmitInput = z.object({
  key,
  username,
  teamId: z.string().min(6).max(40),
  taskId: z.string().min(1).max(40),
  content: shortText(2000),
  link: shortText(300).default(""),
  review: z
    .object({
      verdict: z.enum(["ready", "needs_work"]),
      summary: z.string().max(400),
      checklist: z.array(z.object({ item: z.string(), met: z.boolean(), note: z.string() })).max(10),
      source: z.enum(["ai", "offline"]),
    })
    .nullable(),
});

export const ReactInput = z.object({ key, username, teamId: z.string().min(6).max(40), taskId: z.string().min(1).max(80), emoji: z.enum(["🔥", "👏", "💯"]) });

export const StuckInput = z.object({ key, username, teamId: z.string().min(6).max(40), taskId: z.string().min(1).max(80), reason: z.string().trim().max(200).optional(), message: z.string().trim().max(500).optional() });

/** The lead answers a teammate who is stuck. */
export const StuckReplyInput = z.object({ key, teamId: z.string().min(6).max(40), taskId: z.string().min(1).max(80), text: z.string().trim().min(1, "write a reply first").max(500) });

const teamId = z.string().min(6).max(40);
export const SwapRequestInput = z.object({
  key,
  username,
  teamId,
  toUsername: username,
  taskId: z.string().min(1).max(80),
  backTaskId: z.string().min(1).max(80).optional(),
  reason: z.string().trim().max(200).default(""),
  overload: z.string().trim().max(120).optional(),
});
export const SwapAnswerInput = z.object({ key, username, teamId, swapId: z.string().min(4).max(40), action: z.enum(["accept", "decline", "cancel"]) });
