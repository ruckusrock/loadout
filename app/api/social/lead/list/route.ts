import { socialRoute } from "@/lib/social/route";
import { MeInput } from "@/lib/social/schemas";
import { listLeadTeams } from "@/lib/social/server";

// the teams saved to this account
export const POST = socialRoute(MeInput, async ({ key, username }) => listLeadTeams(key, username));
