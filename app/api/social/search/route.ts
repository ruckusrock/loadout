import { socialRoute } from "@/lib/social/route";
import { SearchInput } from "@/lib/social/schemas";
import { searchProfiles } from "@/lib/social/server";

export const POST = socialRoute(SearchInput, async ({ q, mode }) => ({ profiles: await searchProfiles(q, mode) }));
