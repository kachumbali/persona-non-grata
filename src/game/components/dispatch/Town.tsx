import { useState, type CSSProperties } from "react";
import town from "@/assets/port-hesperia.jpg";
import { dayOf, free, jobView, onDuty, YOU, type JobView } from "../../dispatch/rules";
import { useDispatch } from "../../dispatch/store";
import { Frame, type View } from "./Frame";
import { JobSheet } from "./JobSheet";
import { Face, listed, nameOf } from "./people";
import { PersonSheet } from "./PersonSheet";
import { TipBubble, useTip } from "./Tip";

/** The morning: the town with a number for every job, and the people who can go. */
export function Town({ pack, game, onMenu }: View) {
  const send = useDispatch((s) => s.send);
  const startDay = useDispatch((s) => s.startDay);
  const [job, setJob] = useState<string | null>(null);
  const [person, setPerson] = useState<string | null>(null);
  const day = dayOf(pack, game.day)!;
  const jobs = game.jobs.map((id) => jobView(pack, game, id));
  const team = onDuty(pack, game);
  const idle = free(pack, game);
  const sent = jobs.filter((j) => j.who).length;
  const nobody = jobs.filter((j) => !j.who);

  const { tip, done } = useTip(pack, tipFor(game.day, sent, idle.length, day.you));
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
        label: sent && idle.length ? "Start anyway" : "Start the day",
        quiet: idle.length > 0,
        disabled: !sent,
        onClick: () => {
          done();
          startDay();
        },
      }}
    >
      <div className="dp-town">
        <div className="dp-map-side">
          <div className="dp-map">
            <img src={town} alt="" />
            <Pins pack={pack} game={game} jobs={jobs} onOpen={setJob} />
          </div>
        </div>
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
                      <span>{goes(nameOf(pack, j.who), j.who)}</span>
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
                      <span className="dp-role">
                        {id === YOU ? "Head of the embassy for now" : pack.people[id]?.role}
                      </span>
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

const goes = (name: string, id: string): string => `${name} ${id === YOU ? "go" : "goes"}`;
const consequence = (skip: string): string => skip.replace(/^If nobody goes: /, "");

function tipFor(day: number, sent: number, idle: number, you: boolean): string | null {
  if (day > 1) return you ? "you" : null;
  return sent === 0 ? "town" : idle > 0 ? "sent" : "left";
}

/** Who could still go somewhere. */
function waitingFor(names: string[], ids: string[], jobs: JobView[]): string {
  const more = ids.every((id) => jobs.some((j) => j.who === id));
  const one = names.length === 1 && ids[0] !== YOU;
  if (more) return `${listed(names)} ${one ? "has" : "have"} time for one more job.`;
  return `${listed(names)} ${one ? "has" : "have"} nothing to do yet.`;
}

/**
 * The numbers on the map. The list beside it holds the same jobs as real buttons, so the pins
 * stay out of the way of the keyboard and of screen readers.
 */
function Pins({
  pack,
  game,
  jobs,
  onOpen,
}: Omit<View, "onMenu"> & { jobs: JobView[]; onOpen: (job: string) => void }) {
  const home = pack.places["embassy"]!;
  return (
    <div aria-hidden>
      {jobs.map((j, i) => {
        const place = pack.places[j.place]!;
        // Two jobs at one place stand side by side.
        const here = jobs.filter((other) => sameSpot(pack.places[other.place]!, place));
        const at = {
          "--x": `${place.x}%`,
          "--y": `${place.y}%`,
          "--shift": here.indexOf(j) - (here.length - 1) / 2,
          "--home-x": `${home.x}%`,
          "--home-y": `${home.y}%`,
        } as CSSProperties;
        return (
          <div key={j.id} style={at}>
            <button
              type="button"
              tabIndex={-1}
              className="dp-pin"
              data-sent={j.who !== null}
              onClick={() => onOpen(j.id)}
            >
              <span className="dp-number">{i + 1}</span>
              {here[0] === j && <span className="dp-place">{place.name}</span>}
            </button>
            {j.who && (
              <span key={j.who} className="dp-walker">
                <Face pack={pack} game={game} id={j.who} size={42} />
                <span className="dp-number">{i + 1}</span>
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

const sameSpot = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  a.x === b.x && a.y === b.y;
