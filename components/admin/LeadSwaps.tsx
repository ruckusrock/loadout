import type { MyTeam, PeerSwap } from "@/lib/social/types";
import type { Workspace } from "@/lib/types";
import { snapshotOf } from "./People";

/** The lead's view of the team in the same shape a member sees it, so swaps work the same way for both. */
export function leadTeam(ws: Workspace, peerSwaps: PeerSwap[]): MyTeam | null {
  if (!ws.leadAccount || !ws.shareId) return null;
  const me = ws.leadAccount;
  return {
    invite: { id: "lead", teamId: ws.shareId, teamName: ws.name, teamMode: ws.mode, fromName: "", fromEmoji: "", toUsername: me, status: "accepted", createdAt: 0 },
    swaps: peerSwaps.filter((w) => w.fromUsername === me || w.toUsername === me),
    snapshot: snapshotOf(ws),
    submissions: [],
    reactions: {},
    stuck: {},
  };
}
