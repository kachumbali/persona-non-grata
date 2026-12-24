import { YOU } from "../../dispatch/rules";
import { useDispatch } from "../../dispatch/store";
import { Portrait } from "../Portrait";
import { Frame, type View } from "./Frame";
import { useReveal } from "./reveal";
import { Tale } from "./Tale";
import { PlacePicture } from "./PlacePicture";

/** The player chooses a face. */
export function Who({ pack, game, onMenu }: View) {
  const choose = useDispatch((s) => s.choose);
  return (
    <Frame pack={pack} game={game} onMenu={onMenu} part="" bare>
      <div className="dp-tale" data-kind="dark">
        <PlacePicture place={pack.places["embassy"]!} />
        <section className="dp-start dp-panel" aria-labelledby="dp-who">
          <h2 id="dp-who" className="dp-title">
            Who are you?
          </h2>
          <p className="dp-text">
            You are a diplomat at a small embassy. This morning you are suddenly its boss. Choose
            your face.
          </p>
          <div className="dp-faces">
            {pack.faces.map((face) => (
              <button
                key={face}
                type="button"
                className="retro-button portrait-choice"
                onClick={() => choose(face)}
              >
                <Portrait portrait={face} size={96} />
              </button>
            ))}
          </div>
        </section>
      </div>
    </Frame>
  );
}

/** A colleague explains in three sentences what this is about. */
export function Hello({ pack, game, onMenu }: View) {
  const begin = useDispatch((s) => s.begin);
  const { who, say } = pack.hello;
  const { shown, done, more } = useReveal("hello", say);
  return (
    <Frame
      pack={pack}
      game={game}
      onMenu={onMenu}
      part=""
      bare
      focusKey="hello"
      action={{ label: done ? "Let’s start" : "Next", onClick: done ? begin : more }}
    >
      <Tale
        pack={pack}
        game={game}
        place="embassy"
        faces={[YOU, who]}
        where={pack.places["embassy"]!.name}
        title="Your first morning"
        lines={say}
        shown={shown}
      />
    </Frame>
  );
}
