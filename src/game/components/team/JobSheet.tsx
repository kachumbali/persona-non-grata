import { ChevronLeft, ChevronRight } from "lucide-react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { TRAVEL_DP, useGame } from "../../store";
import {
  available,
  canDo,
  JOB_DP,
  jobs as jobsOf,
  locationOf,
  type Team,
  type TeamJob,
} from "../../team";
import { campaign } from "../../rules";
import type { DispatchPack } from "../../dispatch/types";
import { useUi } from "../../ui";
import { Face, FitSign } from "./people";
import { PlacePicture } from "./PlacePicture";
import { Sheet } from "./Sheet";
import { Things } from "./Things";
import { useTeam } from "./use-team";
import { BY_WHEN, nameOf } from "./words";

/** One job in full: what it is about, by when, what if nobody goes, and who could go. */
export function JobCard({ job, heading = true }: { job: TeamJob; heading?: boolean }) {
  const { pack, team, game } = useTeam()!;
  const { block, sendTeam, planError, pending } = useGame();
  const place = pack.places[job.place]!;
  const canGo = available(pack, team);
  const open = canDo(pack, team, job.id, block);
  return (
    <>
      <div className="dp-strip" aria-hidden>
        <PlacePicture place={place} />
        <span className="dp-place">{place.name}</span>
        <Things things={job.things} />
      </div>
      {heading ? (
        <DialogTitle className="dp-title">{job.title}</DialogTitle>
      ) : (
        <h3 className="dp-title">{job.title}</h3>
      )}
      <p className="dp-text">{job.text}</p>
      <ul className="job-facts">
        <li>
          <strong>Time:</strong> {BY_WHEN[job.until]}
        </li>
        {job.check && (
          <li>
            <strong>On the adviser’s list:</strong> {job.check}
          </li>
        )}
        <li>{job.skip}</li>
      </ul>
      {open ? (
        <ul className="dp-rows" aria-label="Who goes?">
          {job.people.map((p) => {
            const had = !canGo.includes(p.id);
            const task = pending.find((plan) => !plan.job && plan.worker === p.id);
            const busy = had || !!task;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className="retro-button dp-row"
                  aria-pressed={job.who === p.id}
                  disabled={busy}
                  onClick={() => sendTeam(job.id, job.who === p.id ? null : p.id)}
                >
                  <Face pack={pack} game={game} id={p.id} size={48} />
                  <span className="dp-row-text">
                    <span className="dp-row-top">
                      <strong>{nameOf(pack, p.id)}</strong>
                      <FitSign fit={p.fit} />
                      {job.who === p.id && <span className="dp-now">goes</span>}
                      {had && <span className="dp-now">had a job today</span>}
                      {!had && task && <span className="dp-now">busy: {task.source}</span>}
                      {!busy && !p.at && job.who !== p.id && <span className="dp-now">free</span>}
                      {p.at && !busy && (
                        <span className="dp-now">now on: {titleOf(pack, p.at)}</span>
                      )}
                    </span>
                    <span>{p.why}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="dp-skip">
          {job.state === "done" ? "This job is over." : "It is too late for this job."}
        </p>
      )}
      {planError && (
        <p role="alert" className="text-sm text-destructive">
          {planError}
        </p>
      )}
    </>
  );
}

const titleOf = (pack: DispatchPack, id: string) => pack.jobs.find((j) => j.id === id)?.title ?? id;

/** What it takes to do the job in person, from where the player is now. */
function OwnWay({ job, team, onGone }: { job: TeamJob; team: Team; onGone: () => void }) {
  const { pack } = useTeam()!;
  const { block, location, doTeamJob } = useGame();
  if (!canDo(pack, team, job.id, block)) return null;
  const there = locationOf(job.place);
  if (there && there !== location) {
    const name = campaign().locations.find((l) => l.id === there)!.name;
    return (
      <button
        type="button"
        className="retro-button dp-primary"
        onClick={() => {
          onGone();
          useUi.getState().open("travel", there);
        }}
      >
        Go to {name} yourself · {TRAVEL_DP} DP
      </button>
    );
  }
  return (
    <button
      type="button"
      className="retro-button dp-primary"
      onClick={() => {
        if (doTeamJob(job.id, !there)) onGone();
      }}
    >
      {there
        ? `Do it yourself · ${JOB_DP} DP`
        : `Drive there and do it yourself · ${JOB_DP + TRAVEL_DP} DP`}
    </button>
  );
}

/** A job opened from its sign on the map, in a room, or from the list on the computer. */
export function JobSheet({
  id,
  onClose,
  onTurn,
}: {
  id: string;
  onClose: () => void;
  onTurn?: ((id: string) => void) | undefined;
}) {
  const { pack, team } = useTeam()!;
  const all = jobsOf(pack, team);
  const at = all.findIndex((job) => job.id === id);
  const job = all[at];
  if (!job) return null;
  const turn = (by: number) => onTurn?.(all[(at + by + all.length) % all.length]!.id);
  return (
    <Sheet onClose={onClose}>
      <DialogDescription className="sr-only">Who goes, and by when.</DialogDescription>
      <JobCard key={job.id} job={job} />
      <div className="job-buttons">
        {onTurn && all.length > 1 && (
          <button
            type="button"
            className="retro-button dp-small-button"
            aria-label="Job before"
            onClick={() => turn(-1)}
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
        )}
        <OwnWay job={job} team={team} onGone={onClose} />
        {job.who && (
          <button type="button" className="retro-button dp-small-button" onClick={onClose}>
            Done
          </button>
        )}
        {onTurn && all.length > 1 && (
          <button
            type="button"
            className="retro-button dp-small-button"
            aria-label="Next job"
            onClick={() => turn(1)}
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>
        )}
      </div>
    </Sheet>
  );
}
