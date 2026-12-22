import { Button } from "@/components/ui/button";
import { activeChapter } from "../chapters";
import { campaign } from "../rules";
import { useGame } from "../store";
import { currentTip } from "../tips";
import { Portrait } from "./Portrait";

/** A colleague leans in with one sentence. */
export function Tip({ view }: { view: "city" | "place" }) {
  const g = useGame();
  const tip = currentTip(g, view, activeChapter());
  if (!tip) return null;
  const npc = campaign().characters.find((c) => c.id === tip.npc);
  return (
    <aside
      className="scene-tip"
      data-view={view}
      aria-label={`A word from ${npc?.name ?? "a colleague"}`}
    >
      <Portrait portrait={npc?.portrait ?? ""} size={72} />
      <div className="scene-tip-text">
        <p>{tip.text}</p>
        <Button size="sm" variant="outline" onClick={() => g.markFirstHour(`tip:${tip.id}`)}>
          Got it
        </Button>
      </div>
    </aside>
  );
}
