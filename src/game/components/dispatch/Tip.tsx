import { Face } from "./people";
import type { View } from "./Frame";
import { nameOf } from "./words";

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
