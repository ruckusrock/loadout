import { socialRoute } from "@/lib/social/route";
import { RemoveMemberInput } from "@/lib/social/schemas";
import { removeFromTeam } from "@/lib/social/server";

// firm removes someone from the team (frees an employee to join another firm)
export const POST = socialRoute(RemoveMemberInput, async ({ key, teamId, username }) => {
  await removeFromTeam(key, teamId, username);
  return {};
});
