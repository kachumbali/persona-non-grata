import { useState } from "react";
import { dayOf, free, jobView, onDuty, type JobView } from "../../dispatch/rules";
import { useDispatch } from "../../dispatch/store";
import { Frame, type View } from "./Frame";
import { JobSheet } from "./JobSheet";
import { Face } from "./people";
import { PersonSheet } from "./PersonSheet";
import { TipBubble } from "./Tip";
import { TownMap } from "./TownMap";
import { goes, listed, nameOf } from "./words";
import { useTip } from "./tips";

/** The morning: the town with a number for every job, and the colleagues who can go. */
export function Town({ pack, game, onMenu }: View) {
  const send = useDispatch((s) => s.send);
  const toYou = useDispatch((s) => s.toYou);
  const startDay = useDispatch((s) => s.startDay);
  const [job, setJob] = useState<string | null>(null);
  const [person, setPerson] = useState<string | null>(null);
  const day = dayOf(pack, game.day)!;
  const jobs = game.jobs.map((id) => jobView(pack, game, id));
  const team = onDuty(pack, game);
  const idle = free(pack, game);
  const sent = jobs.filter((j) => j.who).length;
  const nobody = jobs.filter((j) => !j.who);

  const { tip, done } = useTip(pack, tipFor(game.day, sent, idle.length));
  const open = jobs.findIndex((j) => j.id === job);

  let line = day.note;
  if (sent && idle.length)
    line = waitingFor(
      idle.map((id) => nameOf(pack, id)),
      idle,
      jobs,
    );
  else if (sent && nobody.length)
    line = nobody.map((j) => `Nobody goes to “${j.title}”: ${consequence(j.skip)}`).join(" ");
  else if (sent) line = "Somebody goes to every job.";

  return (
    <Frame
      pack={pack}
      game={game}
      onMenu={onMenu}
      part="Morning"
      line={line}
      action={{
        label: sent && idle.length ? "Go on anyway" : day.you ? "Next: your turn" : "Start the day",
        quiet: idle.length > 0,
        disabled: !sent,
        onClick: () => {
          done();
          if (day.you) toYou();
          else startDay();
        },
      }}
    >
      <div className="dp-town">
        <TownMap
          pack={pack}
          game={game}
          spots={jobs.map(({ id, place, who }, i) => ({
            id,
            place,
            number: i + 1,
            walker: who ? { who, number: i + 1 } : undefined,
          }))}
          onOpen={setJob}
        />
        <TipBubble pack={pack} game={game} tip={tip} onDone={done} />
        <section className="dp-jobs" aria-labelledby="dp-jobs-title">
          <h2 id="dp-jobs-title" className="dp-list-title">
            Jobs today
          </h2>
          <ol aria-labelledby="dp-jobs-title">
            {jobs.map((j, i) => (
              <li key={j.id}>
                <button
                  type="button"
                  className="retro-button dp-job"
                  data-sent={j.who !== null}
                  onClick={() => setJob(j.id)}
                >
                  <span className="dp-number" aria-hidden>
                    {i + 1}
                  </span>
                  <span className="dp-job-text">
                    <strong>{j.title}</strong>
                    <span>
                      {pack.places[j.place]!.name}
                      {game.left.includes(j.id) && (
                        <span className="dp-tag">left from yesterday</span>
                      )}
                    </span>
                  </span>
                  {j.who ? (
                    <span className="dp-goes">
                      <Face pack={pack} game={game} id={j.who} size={36} />
                      <span>{goes(pack, j.who)}</span>
                    </span>
                  ) : (
                    <span className="dp-goes" data-empty="true">
                      <span className="dp-face" aria-hidden>
                        ?
                      </span>
                      <span>Who goes?</span>
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ol>
        </section>
        <section className="dp-team" aria-labelledby="dp-team-title">
          <h2 id="dp-team-title" className="dp-list-title">
            Your team
          </h2>
          <ul aria-labelledby="dp-team-title">
            {team.map((id) => {
              const at = jobs.find((j) => j.who === id);
              return (
                <li key={id}>
                  <button
                    type="button"
                    className="retro-button"
                    data-busy={!idle.includes(id)}
                    onClick={() => setPerson(id)}
                  >
                    <Face pack={pack} game={game} id={id} size={48} />
                    <span className="dp-team-text">
                      <strong>{nameOf(pack, id)}</strong>
                      <span className="dp-role">{pack.people[id]?.role}</span>
                      <span className="dp-state">{at ? "has a job" : "free"}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      {open >= 0 && (
        <JobSheet
          pack={pack}
          game={game}
          job={jobs[open]!}
          number={open + 1}
          onClose={() => setJob(null)}
          onTurn={(by) => setJob(jobs[(open + by + jobs.length) % jobs.length]!.id)}
          onSend={(who) => {
            send(jobs[open]!.id, who);
            setJob(null);
          }}
        />
      )}
      {person && (
        <PersonSheet
          pack={pack}
          game={game}
          who={person}
          onClose={() => setPerson(null)}
          onSend={(id) => {
            send(id, person);
            setPerson(null);
          }}
        />
      )}
    </Frame>
  );
}

const consequence = (skip: string): string => skip.replace(/^If nobody goes: /, "");

function tipFor(day: number, sent: number, idle: number): string | null {
  if (day > 1) return null;
  return sent === 0 ? "town" : idle > 0 ? "sent" : "left";
}

/** Who could still go somewhere. */
function waitingFor(names: string[], ids: string[], jobs: JobView[]): string {
  const more = ids.every((id) => jobs.some((j) => j.who === id));
  const one = names.length === 1;
  if (more) return `${listed(names)} ${one ? "has" : "have"} time for one more job.`;
  return `${listed(names)} ${one ? "has" : "have"} nothing to do yet.`;
}
