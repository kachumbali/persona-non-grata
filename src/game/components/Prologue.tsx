import { useEffect, useRef, useState } from "react";
import { activeChapter } from "../chapters";
import type { PrologueEffect, PrologueStep } from "../chapters/types";
import { fill } from "../secretary";
import { useGame } from "../store";
import { Portrait } from "./Portrait";
import { Answers } from "./team/Answers";
import { useReveal } from "./team/reveal";
import { Things } from "./team/Things";
import { useSecretary } from "./team/use-team";
import { FlightPicture } from "./FlightPicture";
import "./team/dispatch.css";

/**
 * How the player gets the job: a phone call at five in the morning, a plane full of goats and a
 * landing on the golf course. What is decided on the way counts from the first morning on.
 */
export function Prologue() {
  const steps = activeChapter().prologue?.steps ?? [];
  const arrive = useGame((s) => s.arrive);
  const [at, setAt] = useState(0);
  const [effects, setEffects] = useState<PrologueEffect[]>([]);
  const step = steps[at];
  useEffect(() => {
    if (!step) arrive(effects);
  }, [step, arrive, effects]);
  if (!step) return null;
  return (
    <main className="game-shell retro-game prologue">
      <h1 className="sr-only">The flight to {activeChapter().manifest.city}</h1>
      <button
        type="button"
        className="retro-button dp-small-button prologue-skip"
        onClick={() => setAt(steps.length)}
      >
        Skip the flight
      </button>
      <Panel
        key={step.id}
        step={step}
        onDone={(effect) => {
          if (effect) setEffects([...effects, effect]);
          setAt(at + 1);
        }}
      />
    </main>
  );
}

function Panel({
  step,
  onDone,
}: {
  step: PrologueStep;
  onDone: (effect?: PrologueEffect) => void;
}) {
  const portrait = useGame((s) => s.character?.portrait);
  const secretary = useSecretary();
  const [answer, setAnswer] = useState<number | null>(null);
  const given = answer === null ? undefined : step.answers?.[answer];
  const name = secretary?.person.name ?? "";
  const lines = given ? [given.then] : step.lines.map((line) => fill(line, { name }));
  const id = `${step.id}/${answer ?? ""}`;
  const { shown, done, more } = useReveal(id, lines);
  const open = !!step.answers && !given;
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus({ preventScroll: true }), [id]);
  return (
    <div className="dp-tale" data-kind="flight" data-dark={step.picture === "bedroom"}>
      <FlightPicture picture={step.picture} />
      <div className="dp-tale-front">
        <div className="dp-people">
          <figure className="dp-person">
            <span className="dp-face" aria-hidden>
              <Portrait {...(portrait ? { portrait } : {})} size={144} />
            </span>
            <figcaption>You</figcaption>
          </figure>
          <Things things={step.things} />
          {step.secretary && secretary && (
            <figure className="dp-person" data-side="right">
              <span className="dp-face" aria-hidden>
                <Portrait portrait={secretary.person.portrait} size={144} />
              </span>
              <figcaption>{secretary.first}</figcaption>
            </figure>
          )}
        </div>
        <section className="dp-card" aria-label={step.where}>
          <h2 className="dp-where">{step.where}</h2>
          {given && (
            <p className="dp-picked">
              <span>You:</span> {given.say}
            </p>
          )}
          <div className="dp-lines" aria-live="polite">
            {lines.map((line, i) => (
              <p
                key={line}
                data-told={i < shown}
                style={i < shown ? undefined : { visibility: "hidden" }}
              >
                {line}
              </p>
            ))}
          </div>
          {given?.got && (
            <ul className="talk-changes" aria-label="What you got">
              <li>{given.got}</li>
            </ul>
          )}
          {open && (
            <Answers
              now={{ id, waiting: step.answers!.map(({ say }, index) => ({ index, say })) }}
              asked={done}
              onAnswer={setAnswer}
            />
          )}
          {!(open && done) && (
            <button
              ref={button}
              type="button"
              className="retro-button dp-primary team-next"
              onClick={() => (done ? onDone(given?.effect) : more())}
            >
              {done && step.next ? step.next : "Next"}
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
