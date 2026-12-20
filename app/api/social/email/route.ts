import { socialRoute } from "@/lib/social/route";
import { EmailInput } from "@/lib/social/schemas";
import { setEmail } from "@/lib/social/server";

export const POST = socialRoute(EmailInput, async ({ key, username, email, password }) => setEmail(key, username, email, password));
