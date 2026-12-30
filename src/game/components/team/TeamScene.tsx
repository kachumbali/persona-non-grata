import { useEffect, useRef } from "react";
import { marks, YOU, type Moment } from "../../dispatch/rules";
import { useGame } from "../../store";
import { PULL } from "../../team";
import { Answers } from "./Answers";
import { Changes } from "./Changes";
import { MarkSign } from "./MarkSign";
import { useReveal } from "./reveal";
import { Tale } from "./Tale";
import { useTeamSceneOpen, useTeam } from "./use-team";
import "./dispatch.css";

/**
 * One result, one call, one talk or one stop of the visit, told as a story over the picture. The
 * bar below stays in sight, so that the two meters move with it.
 */
export function TeamScene() {
  const open = useTeamSceneOpen();
  return open ? <Scene /> : null;
}

function Scene() {
  const { team, pack, game } = useTeam()!;
  const now = game.now!;
  const { answerScene, closeScene } = useGame.getState();
  const { shown, done, more } = useReveal(now.id, now.lines);
  const next = useRef<HTMLButtonElement>(null);
  const asked = done && now.waiting !== undefined;
  useEffect(() => next.current?.focus({ preventScroll: true }), [now.id]);
  const stop = game.phase === "visit" ? pack.visit.find((s) => s.id === game.stop) : undefined;
  const list = marks(pack, game);
  const mark = list.find((m) => m.id === stop?.check);
  const report = now.id === "visit/report";
  const alone = (now.phone || game.phase === "talk" || report) && now.faces.length === 1;
  const place = now.phone ? "On the phone" : (pack.places[now.place]?.name ?? "");
  const waiting = team.queue.length;
  return (
    <section className="team-scene" role="dialog" aria-modal="true" aria-label={now.title}>
      <Tale
        key={`${game.phase}/${game.day}/${now.title}`}
        pack={pack}
        game={game}
        place={now.place}
        faces={alone ? [YOU, ...now.faces] : now.faces}
        things={now.things}
        dark={now.dark}
        kind={now.nobody ? "nobody" : now.phone ? "phone" : undefined}
        where={waiting ? `${place} · ${waiting} more after this` : place}
        title={now.title}
        picked={now.picked}
        lines={now.lines}
        voices={now.voices}
        shown={shown}
      >
        <Answers now={now} asked={asked} onAnswer={answerScene} />
        {report && (
          <ul className="dp-checks" aria-label="Her list">
            {list.map((m) => (
              <li key={m.id}>
                <MarkSign mark={m.mark} />
                <span className="dp-check-text">
                  <strong>{m.label}</strong>
                  <span>“{m.note}”</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {!now.waiting && hasResult(now) && (
          <Changes
            pack={pack}
            got={now.got}
            c={now.c * PULL}
            o={now.o * PULL}
            checks={list.filter((m) => now.checks?.some((c) => c.id === m.id))}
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
        {!asked && (
          <button
            ref={next}
            type="button"
            className="retro-button dp-primary team-next"
            onClick={() => (done ? closeScene() : more())}
          >
            {done && !waiting && game.phase !== "visit" ? "Back to work" : "Next"}
          </button>
        )}
      </Tale>
    </section>
  );
}

const hasResult = (now: Moment) => !!now.got || now.c !== 0 || now.o !== 0;
