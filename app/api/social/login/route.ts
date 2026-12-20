import { clientIp, socialRoute } from "@/lib/social/route";
import { LoginInput } from "@/lib/social/schemas";
import { login } from "@/lib/social/server";

// log in with @username or email
export const POST = socialRoute(LoginInput, async ({ key, id, password }, req) => ({
  profile: await login(key, id, password, clientIp(req)),
}));
