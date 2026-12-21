import { socialRoute } from "@/lib/social/route";
import { StuckReplyInput } from "@/lib/social/schemas";
import { replyStuck } from "@/lib/social/server";

export const POST = socialRoute(StuckReplyInput, async ({ key, teamId, taskId, text }) => replyStuck(key, teamId, taskId, text));
