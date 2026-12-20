import { socialRoute } from "@/lib/social/route";
import { PasswordInput } from "@/lib/social/schemas";
import { changePassword } from "@/lib/social/server";

export const POST = socialRoute(PasswordInput, async ({ key, username, password, current }) => changePassword(key, username, password, current));
