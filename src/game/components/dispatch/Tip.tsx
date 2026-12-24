import { useDispatch } from "../../dispatch/store";
import { Face, nameOf } from "./people";
import type { View } from "./Frame";

/**
 * One sentence of help from a colleague, at the moment it is useful. It goes away for good with
 * “Got it”, or when the player goes on.
 */
export function useTip(pack: View["pack"], id: string | null) {
  const read = useDispatch((s) => s.tips);
  const dismiss = useDispatch((s) => s.dismissTip);
  const tip = pack.tips.find((t) => t.id === id && !read.includes(t.id)) ?? null;
  return { tip, done: () => tip && dismiss(tip.id) };
}

export function TipBubble({
  pack,
  game,
  tip,
  onDone,
}: Omit<View, "onMenu"> & {
  tip: View["pack"]["tips"][number] | null;
  onDone: () => void;
}) {
  if (!tip) return null;
  return (
    <aside className="dp-tip" aria-label={`${nameOf(pack, tip.who)} explains`}>
      <Face pack={pack} game={game} id={tip.who} size={42} />
      <p>{tip.text}</p>
      <button type="button" className="retro-button dp-small-button" onClick={onDone}>
        Got it
      </button>
    </aside>
  );
}
