import { marks, memoriesOf, NUMBER_MAX, pick, scenes, verdict } from "../../dispatch/rules";
import { useDispatch } from "../../dispatch/store";
import { Frame, type View } from "./Frame";
import { MarkSign } from "./MarkSign";
import { Face } from "./people";
import { Tale } from "./Tale";
import { feels, nameOf } from "./words";
import { PlacePicture } from "./PlacePicture";

/** Her notebook and her verdict, or the reason why the player has to go. */
export function End({ pack, game, onMenu }: View) {
  const restart = useDispatch((s) => s.restart);
  const frame = {
    pack,
    game,
    onMenu,
    action: { label: "Play again", onClick: restart },
  };
  const all = scenes(pack);
  const seen = game.seen.filter((id) => all.includes(id)).length;
  const left = (
    <p className="dp-seen">
      You have seen {seen} of {all.length} scenes. Send other people, and other things happen.
    </p>
  );

  if (game.over) {
    const fired = pack.fired[game.over];
    return (
      <Frame {...frame} part="The end">
        <Tale
          pack={pack}
          game={game}
          place={fired.place}
          faces={["you", fired.who]}
          things={fired.things}
          where={pack.places[fired.place]?.name ?? ""}
          title={fired.title}
          lines={fired.say}
          shown={fired.say.length}
        >
          <p className="dp-stamp" data-good="false">
            {fired.got}
          </p>
          {left}
        </Tale>
      </Frame>
    );
  }

  const { stamp, say, good } = verdict(pack, game);
  const city = pack.contacts.flatMap(({ who }) => {
    const memory = memoriesOf(game, who).at(-1);
    return memory ? [{ who, memory, feeling: feels(game, who) }] : [];
  });
  return (
    <Frame {...frame} part="The verdict">
      <div className="dp-tale" data-kind="end">
        <PlacePicture place={pack.places["embassy"]!} />
        <article className="dp-notebook">
          <header>
            <h2 className="dp-title">What the adviser writes</h2>
            <p className="dp-stamp" data-good={(good ?? 0) >= 4}>
              {stamp}
            </p>
          </header>
          <div className="dp-verdict">
            <Face pack={pack} game={game} id="adviser" size={72} />
            <p>{pick(say, game.facts)?.text}</p>
          </div>
          <ul className="dp-checks" aria-label="Her notebook">
            {marks(pack, game).map((m) => (
              <li key={m.id}>
                <MarkSign mark={m.mark} />
                <span className="dp-check-text">
                  <strong>{m.label}</strong>
                  <span>“{m.note}”</span>
                </span>
                {m.by && (
                  <span className="dp-by">
                    <Face pack={pack} game={game} id={m.by} size={36} />
                    <span>{nameOf(pack, m.by)}</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
          {city.length > 0 && (
            <>
              <h3 id="dp-city" className="dp-list-title">
                What the city remembers
              </h3>
              <ul className="dp-checks" aria-labelledby="dp-city">
                {city.map(({ who, memory, feeling }) => (
                  <li key={who}>
                    <Face pack={pack} game={game} id={who} size={36} />
                    <span className="dp-check-text">
                      <span className="dp-feeling-top">
                        <strong>{nameOf(pack, who)}</strong>
                        {feeling && (
                          <span className="dp-mood" data-mood={feeling.mood}>
                            {feeling.text}
                          </span>
                        )}
                      </span>
                      <span>{memory.what}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <dl className="dp-finals">
            {(["c", "o"] as const).map((id) => (
              <div key={id}>
                <dt>
                  {pack.numbers[id].name}: {game[id]} of {NUMBER_MAX}
                </dt>
                <dd>{pack.numbers[id].levels.find((l) => game[id] <= l.to)?.text}</dd>
              </div>
            ))}
          </dl>
          {left}
          <p className="dp-seen">
            The Minister herself comes on Day 15. Those days are not built yet.
          </p>
        </article>
      </div>
    </Frame>
  );
}
