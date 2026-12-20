import { clientIp, socialRoute } from "@/lib/social/route";
import { ResetInput } from "@/lib/social/schemas";
import { resetPassword } from "@/lib/social/server";

export const POST = socialRoute(ResetInput, async ({ key, id, code, password }, req) => resetPassword(key, id, code, password, clientIp(req)));
