import { socialRoute } from "@/lib/social/route";
import { LeadRestoreInput } from "@/lib/social/schemas";
import { restoreLeadTeam } from "@/lib/social/server";

// bring a saved team back on this device
export const POST = socialRoute(LeadRestoreInput, async ({ key, username, id }) => restoreLeadTeam(key, username, id));
