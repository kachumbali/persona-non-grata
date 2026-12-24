import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { personView, YOU } from "../../dispatch/rules";
import type { View } from "./Frame";
import { youGo } from "./JobSheet";
import { Face, FitSign, nameOf } from "./people";
import { Sheet } from "./Sheet";

/** One colleague, and how well every job of the day fits. */
export function PersonSheet({
  pack,
  game,
  who,
  onClose,
  onSend,
}: Omit<View, "onMenu"> & {
  who: string;
  onClose: () => void;
  onSend: (job: string) => void;
}) {
  const person = pack.people[who];
  return (
    <Sheet onClose={onClose}>
      <div className="dp-person-head">
        <Face pack={pack} game={game} id={who} size={84} />
        <div>
          <DialogTitle className="dp-title">{nameOf(pack, who)}</DialogTitle>
          {person && <p className="dp-where">{person.role}</p>}
          <DialogDescription className="dp-text">
            {who === YOU ? youGo(pack, game.day) : person?.note}
          </DialogDescription>
        </div>
      </div>
      <ul className="dp-rows" aria-label="Which job?">
        {personView(pack, game, who).map((j) => (
          <li key={j.job}>
            <button
              type="button"
              className="retro-button dp-row"
              aria-pressed={j.here}
              onClick={() => onSend(j.job)}
            >
              <span className="dp-number" aria-hidden>
                {game.jobs.indexOf(j.job) + 1}
              </span>
              <span className="dp-row-text">
                <span className="dp-row-top">
                  <strong>{j.title}</strong>
                  <FitSign fit={j.fit} />
                  {j.here && <span className="dp-now">goes here</span>}
                  {j.taken && (
                    <span className="dp-now">
                      {nameOf(pack, j.taken)} {j.taken === YOU ? "go" : "goes"} there
                    </span>
                  )}
                </span>
                {j.why && <span>{j.why}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
