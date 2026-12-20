import { socialRoute } from "@/lib/social/route";
import { DeleteProfileInput, ProfileInput } from "@/lib/social/schemas";
import { deleteProfile, updateProfile } from "@/lib/social/server";

export const POST = socialRoute(ProfileInput, async ({ key, profile }) => ({ profile: await updateProfile(key, profile) }));

export const DELETE = socialRoute(DeleteProfileInput, async ({ key, username }) => {
  await deleteProfile(key, username);
  return {};
});
