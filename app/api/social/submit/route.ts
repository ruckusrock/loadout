import { socialRoute } from "@/lib/social/route";
import { SubmitInput } from "@/lib/social/schemas";
import { submitRemote } from "@/lib/social/server";

export const POST = socialRoute(SubmitInput, async ({ key, username, teamId, ...sub }) => ({
  submission: await submitRemote(key, username, teamId, sub),
}));
