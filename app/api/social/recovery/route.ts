import { socialRoute } from "@/lib/social/route";
import { RecoveryInput } from "@/lib/social/schemas";
import { regenerateRecovery } from "@/lib/social/server";

export const POST = socialRoute(RecoveryInput, async ({ key, username, password }) => regenerateRecovery(key, username, password));
