import { Undo2 } from "lucide-react";
import {
  dayOf,
  destinations,
  jobOf,
  memoriesOf,
  YOU,
  type Destination,
  type Trip,
} from "../../dispatch/rules";
import { useDispatch } from "../../dispatch/store";
import { Frame, type View } from "./Frame";
import { Face } from "./people";
import { TipBubble } from "./Tip";
import { useTip } from "./tips";
import { TownMap } from "./TownMap";
import { feels, listed, nameOf } from "./words";

/** After the team it is the player's turn: a job that nobody does, or somebody in the city. */
export function You({ pack, game, onMenu }: View) {
  const go = useDispatch((s) => s.go);
  const toTeam = useDispatch((s) => s.toTeam);
  const startDay = useDispatch((s) => s.startDay);
  const { tip, done } = useTip(pack, "you");
  const day = dayOf(pack, game.day)!;
  const all = destinations(pack, game);
  const open = all.filter((d) => !d.taken && !d.closed);
  const jobs = open.filter((d) => d.kind === "job");
  const people = open.filter((d) => d.kind === "person");
  const left = day.you - game.trips.length;
  const titleOf = ({ kind, id }: Trip) =>
    kind === "job" ? jobOf(pack, id)!.title : nameOf(pack, id);
  const names = (list: Destination[]) => listed(list.map((d) => nameOf(pack, d.id)));
  const taken = all.filter((d) => d.taken);
  const quiet = all.filter((d) => d.closed && !d.taken);

  const answers = day.call.away?.who;
  let line = `You have time for ${day.you === 1 ? "one place" : `${count(day.you)} places`}.`;
  if (left === 0)
    line = answers
      ? `You are out all day. ${nameOf(pack, answers)} answers the phone.`
      : "You have no time for another place.";
  else if (game.trips.length) line = `You have time for ${count(left)} more.`;

  const row = (d: Destination) => (
    <li key={keyOf(d)}>
      <button
        type="button"
        className="retro-button dp-job dp-own"
        aria-pressed={d.turn > 0}
        onClick={() => go(d)}
      >
        {d.kind === "job" ? (
          <span className="dp-number" aria-hidden>
            {game.jobs.indexOf(d.id) + 1}
          </span>
        ) : (
          <Face pack={pack} game={game} id={d.id} size={48} />
        )}
        <span className="dp-job-text">
          <strong>{titleOf(d)}</strong>
          <span>{pack.places[d.place]!.name}</span>
          {d.who && <Feeling pack={pack} game={game} who={d.who} named={d.kind === "job"} />}
        </span>
        {d.turn > 0 && (
          <span className="dp-goes">
            <Face pack={pack} game={game} id={YOU} size={36} />
            <span>You go</span>
          </span>
        )}
      </button>
    </li>
  );

  return (
    <Frame
      pack={pack}
      game={game}
      onMenu={onMenu}
      part="Morning"
      line={line}
      action={{
        label: game.trips.length ? "Start the day" : "Stay here",
        quiet: left > 0,
        onClick: () => {
          done();
          startDay();
        },
      }}
    >
      <div className="dp-town">
        <TownMap
          pack={pack}
          game={game}
          spots={open.map((d) => ({
            id: keyOf(d),
            place: d.place,
            ...(d.kind === "job" ? { number: game.jobs.indexOf(d.id) + 1 } : { face: d.id }),
            walker: d.turn ? { who: YOU, number: d.turn } : undefined,
          }))}
          onOpen={(key) => go(open.find((d) => keyOf(d) === key)!)}
        />
        <TipBubble pack={pack} game={game} tip={tip} onDone={done} />
        <section className="dp-plan" aria-labelledby="dp-plan-title">
          <Face pack={pack} game={game} id={YOU} size={48} />
          <div>
            <h2 id="dp-plan-title" className="dp-list-title">
              Where do you go?
            </h2>
            <ol>
              {Array.from({ length: day.you }, (_, i) => {
                const trip = game.trips[i];
                return (
                  <li key={i} data-empty={!trip}>
                    {day.you > 1 && `${i + 1}. `}
                    {trip ? titleOf(trip) : "Nowhere yet"}
                  </li>
                );
              })}
            </ol>
          </div>
          <button type="button" className="retro-button dp-small-button" onClick={toTeam}>
            <Undo2 className="size-5" aria-hidden /> Back
            <span className="dp-wide"> to the team</span>
          </button>
        </section>
        <div className="dp-jobs">
          {jobs.length > 0 && (
            <section>
              <h2 id="dp-own-jobs" className="dp-list-title">
                Jobs that nobody does
              </h2>
              <ul aria-labelledby="dp-own-jobs">{jobs.map(row)}</ul>
            </section>
          )}
          {people.length > 0 && (
            <section>
              <h2 id="dp-own-people" className="dp-list-title">
                People in the city
              </h2>
              <ul aria-labelledby="dp-own-people">{people.map(row)}</ul>
            </section>
          )}
          {taken.length > 0 && (
            <p className="dp-not-today">
              Not today: {names(taken)}. Your team is with them already.
            </p>
          )}
          {quiet.length > 0 && (
            <p className="dp-not-today">Nothing new to talk about: {names(quiet)}.</p>
          )}
        </div>
      </div>
    </Frame>
  );
}

const count = (n: number): string => ["no", "one", "two", "three"][n] ?? String(n);

const keyOf = ({ kind, id }: Trip) => `${kind}/${id}`;

/** How somebody feels about the player, what they remember, and what they can help with. */
function Feeling({
  pack,
  game,
  who,
  named,
}: Omit<View, "onMenu"> & {
  who: string;
  /** The name does not stand above already. */
  named: boolean;
}) {
  const contact = pack.contacts.find((c) => c.who === who);
  if (!contact) return null;
  const memory = memoriesOf(game, who).at(-1);
  const met = memory || contact.meetings.some((m) => game.met.includes(m.id));
  const feeling = feels(game, who);
  const check = pack.checks.find((c) => c.id === contact.check);
  const name = named ? `${nameOf(pack, who)}: ` : "";
  return (
    <span className="dp-feeling">
      <span className="dp-feeling-top">
        {!met && `${name}You have not met yet.`}
        {met && named && nameOf(pack, who)}
        {feeling && (
          <span className="dp-mood" data-mood={feeling.mood}>
            {feeling.text}
          </span>
        )}
      </span>
      {memory && <span>Remembers: {memory.what}</span>}
      {check && <span>Can help with: {check.label}</span>}
    </span>
  );
}
