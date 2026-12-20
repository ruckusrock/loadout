import { socialRoute } from "@/lib/social/route";
import { MeInput } from "@/lib/social/schemas";
import { logout } from "@/lib/social/server";

export const POST = socialRoute(MeInput, async ({ key, username }) => {
  await logout(key, username);
  return {};
});
