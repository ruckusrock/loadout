import { socialRoute } from "@/lib/social/route";
import { MeInput } from "@/lib/social/schemas";
import { me } from "@/lib/social/server";

export const POST = socialRoute(MeInput, async ({ key, username }) => me(key, username));
