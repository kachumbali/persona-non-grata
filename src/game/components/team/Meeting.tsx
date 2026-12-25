import { useState } from "react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useGame } from "../../store";
import { fill } from "../../secretary";
import { free, jobs, openJobs } from "../../team";
import { Portrait } from "../Portrait";
import { AdviserList } from "./TeamJobs";
import { JobCard } from "./JobSheet";
import { Face } from "./people";
import { Sheet } from "./Sheet";
import { useSecretary, useTeam } from "./use-team";
import { nameOf } from "./words";

/**
 * The morning meeting: the secretary says what matters today, then one job after the other with
 * the people who could do it, and at the end who goes where. Nothing is final before the player
 * ends this part of the day.
 */
export function Meeting({ onClose }: { onClose: () => void }) {
  const { pack, team, game } = useTeam()!;
  const { block, holdMeeting } = useGame();
  const { data, person } = useSecretary()!;
  // The list stays as it was at the start, whatever is decided on the way.
  const [list] = useState(() => openJobs(pack, team, block).map((job) => job.id));
  const [page, setPage] = useState(0);
  const all = jobs(pack, team).filter((job) => list.includes(job.id));
  const job = all[page - 1];
  const last = page > all.length;
  const idle = free(pack, team);
  const end = () => {
    holdMeeting();
    onClose();
  };
  const words = fill(data.meeting[String(game.day)] ?? data.meeting["later"]!, {
    jobs: list.length,
    people: idle.length,
  });
  return (
    <Sheet onClose={onClose}>
      <p className="dp-where">
        Morning meeting{job ? ` · Job ${page} of ${all.length}` : last ? " · Who goes where" : ""}
      </p>
      <DialogDescription className="sr-only">Give today’s jobs to your team.</DialogDescription>
      {page === 0 && (
        <>
          <DialogTitle className="dp-title">Day {game.day}: good morning</DialogTitle>
          <div className="meeting-says">
            <Portrait portrait={person.portrait} size={96} />
            <p>
              <strong>{person.name}</strong>
              {words}
            </p>
          </div>
          <ul className="meeting-team" aria-label="In the room">
            {idle.map((who) => (
              <li key={who}>
                <Face pack={pack} game={game} id={who} size={72} />
                <strong>{nameOf(pack, who)}</strong>
                <span>{pack.people[who]!.note}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {job && <JobCard key={job.id} job={job} />}
      {last && (
        <>
          <DialogTitle className="dp-title">Who goes where</DialogTitle>
          <ul className="dp-checks" aria-label="Today’s jobs">
            {all.map((item, i) => (
              <li key={item.id}>
                {item.who ? (
                  <Face pack={pack} game={game} id={item.who} size={48} />
                ) : (
                  <span className="dp-mark" data-mark="open" aria-hidden>
                    ?
                  </span>
                )}
                <span className="dp-check-text">
                  <strong>{item.title}</strong>
                  <span>
                    {item.who
                      ? `${nameOf(pack, item.who)} goes.`
                      : `Nobody yet. Do it yourself, or decide later on your computer.`}
                  </span>
                </span>
                <button
                  type="button"
                  className="retro-button dp-small-button"
                  aria-label={`Change: ${item.title}`}
                  onClick={() => setPage(i + 1)}
                >
                  Change
                </button>
              </li>
            ))}
          </ul>
          <AdviserList />
        </>
      )}
      <div className="job-buttons">
        {page > 0 && (
          <button
            type="button"
            className="retro-button dp-small-button"
            onClick={() => setPage(page - 1)}
          >
            Back
          </button>
        )}
        <button
          type="button"
          className="retro-button dp-primary"
          onClick={() => (last ? end() : setPage(page + 1))}
        >
          {page === 0
            ? "Show me the first job"
            : last
              ? "End the meeting"
              : job?.who
                ? "Next"
                : "Decide later"}
        </button>
      </div>
    </Sheet>
  );
}
