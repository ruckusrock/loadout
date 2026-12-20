import { socialRoute } from "@/lib/social/route";
import { LeadSaveInput } from "@/lib/social/schemas";
import { saveLeadTeam } from "@/lib/social/server";

// back up a team lead's workspace to their account
export const POST = socialRoute(LeadSaveInput, async ({ key, username, workspace }) =>
  saveLeadTeam(key, username, workspace as Parameters<typeof saveLeadTeam>[2]),
);
