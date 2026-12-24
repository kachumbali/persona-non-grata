import { useDispatch } from "../../dispatch/store";
import type { DispatchPack } from "../../dispatch/types";

/**
 * One sentence of help from a colleague, at the moment it is useful. It goes away for good with
 * “Got it”, or when the player goes on.
 */
export function useTip(pack: DispatchPack, id: string | null) {
  const read = useDispatch((s) => s.tips);
  const dismiss = useDispatch((s) => s.dismissTip);
  const tip = pack.tips.find((t) => t.id === id && !read.includes(t.id)) ?? null;
  return { tip, done: () => tip && dismiss(tip.id) };
}
