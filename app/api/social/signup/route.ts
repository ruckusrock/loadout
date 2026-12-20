import { socialRoute } from "@/lib/social/route";
import { ProfileInput } from "@/lib/social/schemas";
import { SocialError, signup } from "@/lib/social/server";

export const POST = socialRoute(ProfileInput, async ({ key, password, email, profile }) => {
  if (!password) throw new SocialError("pick a password (6+ characters)");
  if (!email) throw new SocialError("add your email (it stays private, it's for password resets)");
  return await signup(key, profile, password, email);
});
