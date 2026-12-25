import { useEffect, useState } from "react";
import { KeyRound, Printer } from "lucide-react";
import { useGame } from "../../store";
import { FAX_DP, faxes, PULL } from "../../team";
import { marks } from "../../dispatch/rules";
import { Answers } from "./Answers";
import { Changes } from "./Changes";
import { calm } from "./reveal";
import { Things } from "./Things";
import { useTeam } from "./use-team";
import "./dispatch.css";

/** Today's papers on the machine. Secret ones arrive in code, until the key is turned. */
export function TeamFaxes() {
  const at = useTeam();
  const openTeamFax = useGame((s) => s.openTeamFax);
  if (!at) return null;
  const { pack, team, game } = at;
  if (game.now?.fax && game.phase === "fax") return <Paper key={`${game.day}/${game.fax}`} />;
  const list = faxes(pack, team);
  if (!list.length) return null;
  return (
    <section className="team-faxes" aria-label="Today’s faxes">
      <h3 className="dp-list-title">On the machine today</h3>
      <ul>
        {list.map((fax) => (
          <li key={fax.index}>
            <button
              type="button"
              className="retro-button dp-row"
              onClick={() => openTeamFax(fax.index)}
            >
              {fax.secret ? (
                <KeyRound className="size-5" aria-hidden />
              ) : (
                <Printer className="size-5" aria-hidden />
              )}
              <span className="dp-row-text">
                <strong>
                  {fax.subject}
                  {fax.secret && " (secret)"}
                </strong>
                <span>
                  {fax.from}
                  {fax.open && " · wants an answer today"}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Paper() {
  const { pack, game } = useTeam()!;
  const { answerScene, closeScene, planError } = useGame();
  const now = game.now!;
  const { from, text, secret = false } = now.fax!;
  const [turned, setTurned] = useState(!secret || now.picked !== undefined);
  const told = useDecoded(text, turned, !secret || now.picked !== undefined);
  const plain = told >= text.length;
  // The paper is put back when the window closes.
  useEffect(() => () => closeScene(), [closeScene]);
  return (
    <article className="dp-fax" aria-label={now.title}>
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
        <h3 className="dp-title">{now.title}</h3>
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
      {!now.waiting && (now.got || now.memory) && (
        <Changes
          pack={pack}
          got={now.got}
          c={now.c * PULL}
          o={now.o * PULL}
          checks={marks(pack, game).filter((m) => now.checks?.some((c) => c.id === m.id))}
          memory={now.memory}
        />
      )}
      {!turned && (
        <button type="button" className="retro-button dp-primary" onClick={() => setTurned(true)}>
          Turn the key
        </button>
      )}
      {turned && <Answers now={now} asked={plain} onAnswer={answerScene} dp={FAX_DP} />}
      {planError && (
        <p role="alert" className="text-sm text-destructive">
          {planError}
        </p>
      )}
      <button type="button" className="retro-button dp-small-button" onClick={closeScene}>
        {now.waiting ? "Answer later" : "Put it away"}
      </button>
    </article>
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
