import { dayOf } from "../../dispatch/rules";
import { useDispatch } from "../../dispatch/store";
import { Frame, type View } from "./Frame";
import { Face } from "./people";
import { TipBubble } from "./Tip";
import { nameOf, signed } from "./words";
import { PlacePicture } from "./PlacePicture";
import { useTip } from "./tips";

/** The evening: what the day brought, and three people who want to talk to you. */
export function Evening({ pack, game, onMenu }: View) {
  const talkTo = useDispatch((s) => s.talkTo);
  const { tip, done } = useTip(pack, "evening");
  const talks = dayOf(pack, game.day)?.evening ?? [];
  const today = game.log.filter((entry) => entry.day === game.day);
  return (
    <Frame
      pack={pack}
      game={game}
      onMenu={onMenu}
      part="Evening"
      line="There is time for one talk. Then you go to bed."
    >
      <div className="dp-tale" data-kind="dark">
        <PlacePicture place={pack.places["embassy"]!} />
        <div className="dp-evening">
          <h2 className="dp-title">The evening of Day {game.day}</h2>
          <TipBubble pack={pack} game={game} tip={tip} onDone={done} />
          <div className="dp-evening-parts">
            <section className="dp-panel" aria-labelledby="dp-who-talks">
              <h3 id="dp-who-talks" className="dp-list-title">
                Who do you talk to?
              </h3>
              <ul className="dp-rows">
                {talks.map((talk, i) => (
                  <li key={talk.who}>
                    <button
                      type="button"
                      className="retro-button dp-row"
                      onClick={() => {
                        done();
                        talkTo(i);
                      }}
                    >
                      <Face pack={pack} game={game} id={talk.who} size={48} />
                      <span className="dp-row-text">
                        <strong>{nameOf(pack, talk.who)}</strong>
                        <span>{talk.wants}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
            <section className="dp-panel" aria-labelledby="dp-today">
              <h3 id="dp-today" className="dp-list-title">
                What happened today
              </h3>
              <ul className="dp-log" aria-labelledby="dp-today">
                {today.map((entry) => (
                  <li key={entry.title}>
                    {entry.who ? (
                      <Face pack={pack} game={game} id={entry.who} size={30} />
                    ) : (
                      <span className="dp-face" data-empty="true" aria-hidden>
                        ?
                      </span>
                    )}
                    <span className="dp-log-text">
                      <span>
                        {entry.title} ({entry.who ? nameOf(pack, entry.who) : "nobody went"})
                      </span>
                      <strong>{entry.got}</strong>
                    </span>
                    <span className="dp-log-numbers">
                      {(["c", "o"] as const).map((id) =>
                        entry[id] ? (
                          <span key={id} data-good={entry[id] > 0}>
                            {pack.numbers[id].name} {signed(entry[id])}
                          </span>
                        ) : null,
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>
    </Frame>
  );
}
