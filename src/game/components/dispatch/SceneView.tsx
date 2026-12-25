import { marks, ready, YOU, type Moment } from "../../dispatch/rules";
import { useDispatch } from "../../dispatch/store";
import type { DispatchPack } from "../../dispatch/types";
import { Answers } from "./Answers";
import { Changes } from "./Changes";
import { Frame, type View } from "./Frame";
import { MarkSign } from "./MarkSign";
import { useReveal } from "./reveal";
import { Tale } from "./Tale";
import { TipBubble } from "./Tip";
import { useTip } from "./tips";

/** One result, one phone call, one evening talk or one stop of the visit, told as a story. */
export function SceneView({ pack, game, onMenu }: View) {
  const now = game.now!;
  const next = useDispatch((s) => s.next);
  const { shown, done, more } = useReveal(now.id, now.lines);
  const asked = done && now.waiting !== undefined;
  const moved = now.c !== 0 || now.o !== 0;
  const help = moved ? "numbers" : ready(pack, game) > 0 ? "list" : null;
  const { tip, done: read } = useTip(pack, done && !now.waiting ? help : null);

  const check = pack.visit.find((stop) => game.phase === "visit" && stop.id === game.stop)?.check;
  const mark = marks(pack, game).find((m) => m.id === check);
  const onNext = () => {
    if (!done) return more();
    read();
    next();
  };
  return (
    <Frame
      pack={pack}
      game={game}
      onMenu={onMenu}
      part={PART[game.phase] ?? "The day"}
      line={asked ? "What do you say?" : undefined}
      action={asked ? undefined : { label: "Next", onClick: onNext }}
      change={now.waiting ? undefined : { ...now, told: done }}
      focusKey={now.id}
    >
      <Tale
        key={`${game.phase}/${game.day}/${game.step}/${game.stop}`}
        pack={pack}
        game={game}
        place={now.place}
        faces={facesOf(now, game.phase === "talk")}
        things={now.things}
        dark={now.dark}
        kind={now.nobody ? "nobody" : now.phone ? "phone" : undefined}
        where={whereOf(pack, game)}
        title={now.title}
        picked={now.picked}
        lines={now.lines}
        voices={now.voices}
        shown={shown}
      >
        <Answers now={now} asked={asked} />
        {!now.waiting && (now.got || moved) && (
          <Changes
            pack={pack}
            got={now.got}
            c={now.c}
            o={now.o}
            checks={marks(pack, game).filter((m) => now.checks?.some((c) => c.id === m.id))}
            memory={now.memory}
            hidden={!done}
          />
        )}
        {mark && !now.waiting && (
          <p className="dp-slip" style={done ? undefined : { visibility: "hidden" }}>
            <MarkSign mark={mark.mark} />
            <span>
              <strong>She writes:</strong> “{mark.note}”
            </span>
          </p>
        )}
        <TipBubble pack={pack} game={game} tip={tip} onDone={read} />
      </Tale>
    </Frame>
  );
}

const PART: Partial<Record<View["game"]["phase"], string>> = {
  steps: "The day",
  talk: "Evening",
  visit: "The visit",
};

/** On the phone and in the evening the player is part of the picture. */
const facesOf = (now: Moment, evening: boolean): string[] =>
  (now.phone || evening) && now.faces.length === 1 ? [YOU, ...now.faces] : now.faces;

function whereOf(pack: DispatchPack, game: View["game"]): string {
  const now = game.now!;
  const place = now.phone ? "On the phone" : (pack.places[now.place]?.name ?? "");
  return game.phase === "steps" ? `${place} · ${game.step + 1} of ${game.steps.length}` : place;
}
