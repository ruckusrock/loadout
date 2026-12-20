import { socialRoute } from "@/lib/social/route";
import { SwapAnswerInput, SwapRequestInput } from "@/lib/social/schemas";
import { answerSwap, requestSwap } from "@/lib/social/server";

// Teammates swap tasks between themselves. POST asks, PATCH accepts, declines or cancels.
export const POST = socialRoute(SwapRequestInput, async ({ key, username, ...input }) => requestSwap(key, username, input));
export const PATCH = socialRoute(SwapAnswerInput, async ({ key, username, teamId, swapId, action }) => answerSwap(key, username, teamId, swapId, action));
