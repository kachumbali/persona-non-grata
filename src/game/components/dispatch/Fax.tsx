import { useEffect, useRef, useState } from "react";
import { KeyRound } from "lucide-react";
import { marks } from "../../dispatch/rules";
import { useDispatch } from "../../dispatch/store";
import { Answers } from "./Answers";
import { Changes } from "./Changes";
import { Frame, type View } from "./Frame";
import { PlacePicture } from "./PlacePicture";
import { calm } from "./reveal";
import { Things } from "./Things";
import { TipBubble } from "./Tip";
import { useTip } from "./tips";

/** The fax machine. Every paper starts anew, so that the key has to be turned for each of them. */
export const Fax = (view: View) => <Paper key={`${view.game.day}/${view.game.fax}`} {...view} />;

function Paper({ pack, game, onMenu }: View) {
  const now = game.now!;
  const { from, text, secret = false } = now.fax!;
  const next = useDispatch((s) => s.next);
  const [turned, setTurned] = useState(!secret || now.picked !== undefined);
  const told = useDecoded(text, turned, !secret || now.picked !== undefined);
  const plain = told >= text.length;
  const { tip, done } = useTip(pack, secret ? "fax" : null);
  // On a small screen the end of the paper matters most once it says what came of the answer.
  const paper = useRef<HTMLElement>(null);
  useEffect(() => {
    if (now.picked && paper.current) paper.current.scrollTop = paper.current.scrollHeight;
  }, [now.picked]);
  const asked = plain && now.waiting !== undefined;

  let action = { label: "Next", onClick: next };
  if (!turned)
    action = {
      label: "Turn the key",
      onClick: () => {
        done();
        setTurned(true);
      },
    };
  return (
    <Frame
      pack={pack}
      game={game}
      onMenu={onMenu}
      part="Morning"
      line={asked ? "What do you answer?" : undefined}
      action={turned && now.waiting ? undefined : action}
      change={now.waiting ? undefined : { ...now, told: true }}
      focusKey={now.id}
    >
      <div className="dp-tale" data-kind="paper">
        <PlacePicture place={pack.places["embassy"]!} />
        <div className="dp-fax-machine">
          <article ref={paper} className="dp-fax" aria-label={now.title}>
            <header>
              <div>
                <p className="dp-where">Fax from</p>
                <p className="dp-fax-from">{from}</p>
              </div>
              {secret && (
                <p className="dp-secret">
                  <KeyRound className="size-4" aria-hidden /> Secret
                </p>
              )}
            </header>
            <div className="dp-fax-body">
              <h2 className="dp-title">{now.title}</h2>
              <Things things={now.things} />
            </div>
            {plain ? (
              <p className="dp-fax-text">{text}</p>
            ) : (
              <p className="dp-fax-text" data-code>
                <span className="sr-only">This fax is in code.</span>
                <span aria-hidden>
                  {text.slice(0, told)}
                  <span className="dp-code">{inCode(text.slice(told))}</span>
                </span>
              </p>
            )}
            {now.picked && (
              <p className="dp-picked">
                <span>You:</span> {now.picked}
              </p>
            )}
            {now.lines.length > 0 && (
              <div className="dp-lines" aria-live="polite">
                {now.lines.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
            )}
            {turned && <Answers now={now} asked={asked} />}
            {!now.waiting && (now.got || now.memory) && (
              <Changes
                pack={pack}
                got={now.got}
                c={now.c}
                o={now.o}
                checks={marks(pack, game).filter((m) => now.checks?.some((c) => c.id === m.id))}
                memory={now.memory}
              />
            )}
          </article>
          <TipBubble pack={pack} game={game} tip={tip} onDone={done} />
        </div>
      </div>
    </Frame>
  );
}

const STEPS = 30;
const STEP_MS = 50;

/** How many letters can be read already: the machine needs a moment for the whole paper. */
function useDecoded(text: string, turned: boolean, plain: boolean): number {
  const [step, setStep] = useState(0);
  const all = plain || (turned && calm()) || step >= STEPS;
  useEffect(() => {
    if (!turned || all) return;
    const timer = window.setInterval(() => setStep((n) => n + 1), STEP_MS);
    return () => window.clearInterval(timer);
  }, [turned, all]);
  return all ? text.length : Math.floor((step / STEPS) * text.length);
}

const LETTERS = "XQ7ZK4WJ9VH3";
/** The words keep their length, so that the paper does not move when it is decoded. */
const inCode = (text: string): string =>
  text.replace(/[^\s]/g, (letter, at: number) => {
    return LETTERS[(letter.charCodeAt(0) * 7 + at * 5) % LETTERS.length]!;
  });
