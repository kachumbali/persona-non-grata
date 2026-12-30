import { useState } from "react";
import { marks, ready, YOU } from "../../dispatch/rules";
import { useGame } from "../../store";
import { ADVISER_DAY, jobs, meetingOpen } from "../../team";
import { useUi } from "../../ui";
import { JobSheet } from "./JobSheet";
import { MarkSign } from "./MarkSign";
import { Face } from "./people";
import { useTeam } from "./use-team";
import { BY_WHEN, nameOf } from "./words";
import "./dispatch.css";

/** Today's jobs on the computer: who is on the way, what is open, and how it went. */
export function TeamJobs() {
  const at = useTeam();
  const { day, block, location } = useGame();
  const [open, setOpen] = useState<string | null>(null);
  if (!at) return <p className="p-4">There are no team jobs in this posting.</p>;
  const { pack, team, game } = at;
  const list = jobs(pack, team);
  const results = game.log.filter((entry) => entry.day === day);
  return (
    <div className="team-jobs">
      <h3 className="dp-list-title">Team jobs for today</h3>
      {!list.length && <p>There are no jobs for the team today.</p>}
      <ul className="dp-checks" aria-label="Team jobs">
        {list.map((job) => {
          const result = results.find((entry) => entry.title === job.title);
          const late = job.state === "open" && job.until < block;
          return (
            <li key={job.id}>
              {job.who ? (
                <Face pack={pack} game={game} id={job.who} size={48} />
              ) : (
                <span
                  className="dp-mark"
                  data-mark={job.state === "done" ? "bad" : "open"}
                  aria-hidden
                >
                  {job.state === "done" ? "✗" : "?"}
                </span>
              )}
              <span className="dp-check-text">
                <strong>{job.title}</strong>
                <span>
                  {result
                    ? `${result.who ? (result.who === YOU ? "You" : nameOf(pack, result.who)) : "Nobody"}: ${result.got}`
                    : job.who
                      ? `${nameOf(pack, job.who)} is on the way. You hear more when this part of the day ends.`
                      : late || job.state === "done"
                        ? "It is too late for this job."
                        : `Nobody goes yet. There is time ${BY_WHEN[job.until]}.`}
                </span>
              </span>
              <button
                type="button"
                className="retro-button dp-small-button"
                aria-label={`Open: ${job.title}`}
                onClick={() => setOpen(job.id)}
              >
                {job.state === "open" && !late ? (job.who ? "Change" : "Send somebody") : "Read"}
              </button>
            </li>
          );
        })}
      </ul>
      {meetingOpen(team, block) && location === "embassy" && (
        <button
          type="button"
          className="retro-button dp-primary"
          onClick={() => useUi.getState().open("meeting")}
        >
          Start the morning meeting
        </button>
      )}
      <AdviserList />
      {open && <JobSheet id={open} onClose={() => setOpen(null)} onTurn={setOpen} />}
    </div>
  );
}

/** The six things the adviser will test, and who arranged them. Gone when she has gone. */
export function AdviserList() {
  const { pack, game } = useTeam()!;
  if (game.day > ADVISER_DAY) return null;
  return (
    <details className="adviser-list">
      <summary>
        The adviser’s list for the evening of Day {ADVISER_DAY}: {ready(pack, game)} of{" "}
        {pack.checks.length} ready
      </summary>
      <ul className="dp-checks">
        {marks(pack, game).map((m) => (
          <li key={m.id}>
            <MarkSign mark={m.mark} />
            <span className="dp-check-text">
              <strong>{m.label}</strong>
              <span>{m.text}</span>
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
