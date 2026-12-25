import { activeChapter } from "../../chapters";
import { useDispatch } from "../../dispatch/store";

/** The way into the new form from the title screen, next to the careers of the old one. */
export function DaysPanel({ onPlay }: { onPlay: () => void }) {
  const game = useDispatch((s) => s.game);
  const started = useDispatch((s) => s.started());
  const restart = useDispatch((s) => s.restart);
  const days = activeChapter().dispatch?.days.length;
  if (!days) return null;
  const running = started && game.phase !== "end";
  const again = () => {
    restart();
    onPlay();
  };
  return (
    <section className="dp-days" aria-labelledby="dp-days-title">
      <h2 id="dp-days-title" className="dp-title">
        New: Send people to jobs
      </h2>
      <p>
        Days 1 to {days} in a new form. In the morning you answer the faxes. Then you send your team
        to jobs, and you go into town yourself. People remember what you say to them. It takes about
        twenty minutes. Your careers below stay as they are.
      </p>
      <div className="dp-days-buttons">
        <button
          type="button"
          className="retro-button dp-primary"
          onClick={game.phase === "end" ? again : onPlay}
        >
          {running ? `Continue on Day ${game.day}` : `Play Days 1 to ${days}`}
        </button>
        {running && (
          <button type="button" className="retro-button dp-small-button" onClick={again}>
            Start again
          </button>
        )}
      </div>
    </section>
  );
}
