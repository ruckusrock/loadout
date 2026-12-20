import { socialRoute } from "@/lib/social/route";
import { InviteInput, RespondInput } from "@/lib/social/schemas";
import { createInvite, respondInvite } from "@/lib/social/server";

// firm admin sends an invite
export const POST = socialRoute(InviteInput, async ({ key, ...invite }) => ({ invite: await createInvite(key, invite) }));

// employee accepts or declines
export const PATCH = socialRoute(RespondInput, async ({ key, username, inviteId, accept }) => ({
  invite: await respondInvite(key, username, inviteId, accept),
}));
