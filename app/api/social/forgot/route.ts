import { clientIp, socialRoute } from "@/lib/social/route";
import { ForgotInput } from "@/lib/social/schemas";
import { forgotPassword } from "@/lib/social/server";

export const POST = socialRoute(ForgotInput, async ({ id }, req) => forgotPassword(id, clientIp(req)));
