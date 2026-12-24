import { ChevronLeft, ChevronRight } from "lucide-react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { dayOf, YOU, type JobView } from "../../dispatch/rules";
import type { View } from "./Frame";
import { Face, FitSign, nameOf } from "./people";
import { PlacePicture } from "./pictures";
import { Sheet } from "./Sheet";

/** What a player who goes in person should know: there is no fit, but the phone is not answered. */
export function youGo(pack: View["pack"], day: number): string {
  const answers = dayOf(pack, day)?.call.away?.who;
  const phone = answers ? ` ${nameOf(pack, answers)} answers the phone while you are out.` : "";
  return `You decide there what to say.${phone}`;
}

/** One job: what it is about, what happens if nobody goes, and who could go. */
export function JobSheet({
  pack,
  game,
  job,
  number,
  onClose,
  onTurn,
  onSend,
}: Omit<View, "onMenu"> & {
  job: JobView;
  number: number;
  onClose: () => void;
  onTurn: (by: number) => void;
  onSend: (who: string) => void;
}) {
  const place = pack.places[job.place]!;
  const title = (id: string) => pack.jobs.find((j) => j.id === id)?.title ?? id;
  return (
    <Sheet onClose={onClose}>
      <div className="dp-strip" aria-hidden>
        <PlacePicture place={place} />
        <span className="dp-number">{number}</span>
        <span className="dp-place">{place.name}</span>
      </div>
      <DialogTitle className="dp-title">{job.title}</DialogTitle>
      <DialogDescription className="dp-text">{job.text}</DialogDescription>
      <p className="dp-skip">{job.skip}</p>
      <ul className="dp-rows" aria-label="Who goes?">
        {job.people.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className="retro-button dp-row"
              aria-pressed={job.who === p.id}
              onClick={() => (job.who === p.id ? onClose() : onSend(p.id))}
            >
              <Face pack={pack} game={game} id={p.id} size={48} />
              <span className="dp-row-text">
                <span className="dp-row-top">
                  <strong>{nameOf(pack, p.id)}</strong>
                  <FitSign fit={p.fit} />
                  {job.who === p.id && <span className="dp-now">goes</span>}
                  {p.at && <span className="dp-now">now on: {title(p.at)}</span>}
                </span>
                <span>{p.id === YOU ? youGo(pack, game.day) : p.why}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="dp-turn">
        <button
          type="button"
          className="retro-button dp-small-button"
          aria-label="Job before"
          onClick={() => onTurn(-1)}
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        {job.who && (
          <button
            type="button"
            className="retro-button dp-small-button"
            onClick={() => onSend(job.who!)}
          >
            Send nobody
          </button>
        )}
        <button
          type="button"
          className="retro-button dp-small-button"
          aria-label="Next job"
          onClick={() => onTurn(1)}
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
    </Sheet>
  );
}
