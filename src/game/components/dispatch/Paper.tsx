import { useDispatch } from "../../dispatch/store";
import type { Headline } from "../../dispatch/types";
import { Changes } from "./Changes";
import { Frame, type View } from "./Frame";
import { PlacePicture } from "./PlacePicture";

/** The newspaper of the morning tells what the city made of yesterday. */
export function Paper({ pack, game, onMenu }: View) {
  const openTown = useDispatch((s) => s.openTown);
  const [main, ...small] = game.paper ?? [];
  const sum = (key: "c" | "o") =>
    (game.paper ?? []).reduce((total, story) => total + (story[key] ?? 0), 0);
  return (
    <Frame
      pack={pack}
      game={game}
      onMenu={onMenu}
      part="Morning"
      action={{ label: "On to the jobs", onClick: openTown }}
      change={{ id: `paper/${game.day}`, c: sum("c"), o: sum("o"), told: true }}
    >
      <div className="dp-tale" data-kind="paper">
        <PlacePicture place={pack.places["embassy"]!} />
        <article className="dp-paper">
          <h2 className="newspaper-title">{pack.newspaper}</h2>
          <p className="dp-dateline">
            <span>Port Hesperia</span>
            <span>Day {game.day}</span>
          </p>
          {main && <Story pack={pack} story={main} />}
          <div className="dp-small-stories">
            {small.map((story) => (
              <Story key={story.head} pack={pack} story={story} />
            ))}
          </div>
        </article>
      </div>
    </Frame>
  );
}

function Story({ pack, story }: { pack: View["pack"]; story: Headline }) {
  return (
    <section className="dp-story">
      <h3>{story.head}</h3>
      <p>{story.text}</p>
      {(story.got || story.c || story.o) && (
        <Changes pack={pack} got={story.got} c={story.c} o={story.o} />
      )}
    </section>
  );
}
