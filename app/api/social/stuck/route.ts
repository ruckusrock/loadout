import { socialRoute } from "@/lib/social/route";
import { StuckInput } from "@/lib/social/schemas";
import { setStuck } from "@/lib/social/server";

export const POST = socialRoute(StuckInput, async ({ key, username, teamId, taskId, reason, message }) => setStuck(key, username, teamId, taskId, reason, message));
