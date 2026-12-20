import { socialRoute } from "@/lib/social/route";
import { TeamSyncInput } from "@/lib/social/schemas";
import { syncTeam } from "@/lib/social/server";

export const POST = socialRoute(TeamSyncInput, async ({ key, teamId, snapshot, appliedSwaps }) => syncTeam(key, teamId, snapshot, appliedSwaps));
