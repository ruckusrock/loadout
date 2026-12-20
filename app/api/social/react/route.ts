import { socialRoute } from "@/lib/social/route";
import { ReactInput } from "@/lib/social/schemas";
import { reactTo } from "@/lib/social/server";

export const POST = socialRoute(ReactInput, async ({ key, username, teamId, taskId, emoji }) => reactTo(key, username, teamId, taskId, emoji));
