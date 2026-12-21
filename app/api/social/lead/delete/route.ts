import { socialRoute } from "@/lib/social/route";
import { LeadDeleteInput } from "@/lib/social/schemas";
import { deleteLeadTeam } from "@/lib/social/server";

// permanently delete a team (the lead's backup, its invites and the shared copy)
export const POST = socialRoute(LeadDeleteInput, async ({ key, ...input }) => {
  await deleteLeadTeam(key, input);
});
