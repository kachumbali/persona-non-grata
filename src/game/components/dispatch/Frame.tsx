import { useEffect, useRef, useState, type ReactNode } from "react";
import { ClipboardList, Menu } from "lucide-react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { marks, NUMBER_MAX, ready, type DispatchState } from "../../dispatch/rules";
import type { DispatchPack, Mark } from "../../dispatch/types";
import { MusicToggle } from "../MusicToggle";
import { Face, nameOf } from "./people";
import { Sheet } from "./Sheet";

export interface View {
  pack: DispatchPack;
  game: DispatchState;
  onMenu: () => void;
}

/** The one button that goes on. It is always in the same place. */
export interface Action {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** Works, but something is still open. */
  quiet?: boolean;
}

/**
 * What stays the same on every screen: the day and the adviser's list above, the two numbers and
 * the one button below. The picture and everything in it is what changes.
 */
export function Frame({
  pack,
  game,
  onMenu,
  part,
  line,
  action,
  change,
  focusKey,
  bare = false,
  children,
}: View & {
  /** The part of the day, beside its number. */
  part: string;
  line?: ReactNode;
  action?: Action | undefined;
  /** What the open scene changes. Before its result is told, the old numbers stay. */
  change?: { id: string; c: number; o: number; told: boolean } | undefined;
  /** The button gets the focus again when this changes. */
  focusKey?: string;
  /** Before the first morning there are no numbers and no list yet. */
  bare?: boolean;
  children: ReactNode;
}) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus({ preventScroll: true }), [focusKey]);
  const number = (id: "c" | "o") => (
    <NumberOrb
      pack={pack}
      id={id}
      value={game[id] - (change && !change.told ? change[id] : 0)}
      change={change?.told ? change[id] : 0}
      changeKey={change?.id ?? ""}
    />
  );
  return (
    <main className="game-shell retro-game dp-game" data-phase={game.phase}>
      <header className="dp-top">
        <h1 className="dp-day">
          {bare ? "Persona Non Grata" : `Day ${game.day} of ${pack.days.length}`}
          {part && <span className="dp-part">{part}</span>}
        </h1>
        {!bare && <AdviserList pack={pack} game={game} />}
        <MusicToggle />
        <button type="button" className="hud-phone" aria-label="Main menu" onClick={onMenu}>
          <Menu className="size-5" />
        </button>
      </header>
      <div className="dp-stage">{children}</div>
      <footer className="hud-bar dp-bar" hidden={bare && !action}>
        {!bare && number("c")}
        <div className="dp-go">
          {line && <div className="dp-line">{line}</div>}
          {action && (
            <button
              ref={button}
              type="button"
              className="retro-button dp-primary"
              data-quiet={action.quiet}
              disabled={action.disabled}
              onClick={action.onClick}
            >
              {action.label}
            </button>
          )}
        </div>
        {!bare && number("o")}
      </footer>
    </main>
  );
}

/** Capital or Ombrazia: how full it is, what just changed, and on request what it means. */
function NumberOrb({
  pack,
  id,
  value,
  change,
  changeKey,
}: {
  pack: DispatchPack;
  id: "c" | "o";
  value: number;
  change: number;
  changeKey: string;
}) {
  const [open, setOpen] = useState(false);
  const { name, what, levels } = pack.numbers[id];
  const level = levels.find((l) => value <= l.to)?.text ?? "";
  return (
    <>
      <button
        type="button"
        className="hud-orb-wrap dp-orb"
        aria-label={`${name}: ${value} of ${NUMBER_MAX}. What does it mean?`}
        onClick={() => setOpen(true)}
      >
        <span className="hud-orb" data-kind={id === "o" ? "host" : "hq"} data-low={value <= 2}>
          <span
            className="hud-orb-fill"
            style={{ display: "block", height: `${(value / NUMBER_MAX) * 100}%` }}
          />
          <span className="hud-orb-value">{value}</span>
        </span>
        <span className="hud-label">{name}</span>
        {change !== 0 && (
          <span key={changeKey} className="hud-change" data-good={change > 0}>
            {signed(change)}
          </span>
        )}
      </button>
      {open && (
        <Sheet onClose={() => setOpen(false)}>
          <DialogTitle className="dp-title">{name}</DialogTitle>
          <DialogDescription className="dp-text">
            {what} It goes from 0 to {NUMBER_MAX}. If it falls to 0, you have to go.
          </DialogDescription>
          <p>
            <strong>
              Now {value} of {NUMBER_MAX}:
            </strong>{" "}
            {level}
          </p>
        </Sheet>
      )}
    </>
  );
}

export const signed = (change: number): string => `${change > 0 ? "+" : "−"}${Math.abs(change)}`;

const SIGN: Record<Mark, { sign: string; text: string }> = {
  ok: { sign: "✓", text: "Arranged" },
  odd: { sign: "~", text: "Arranged, more or less" },
  bad: { sign: "✗", text: "Not arranged" },
  open: { sign: "?", text: "Still open" },
};

export function MarkSign({ mark }: { mark: Mark }) {
  return (
    <span className="dp-mark" data-mark={mark} title={SIGN[mark].text}>
      <span aria-hidden>{SIGN[mark].sign}</span>
      <span className="sr-only">{SIGN[mark].text}.</span>
    </span>
  );
}

/** The six things the adviser will test, how they stand and who arranged them. */
function AdviserList({ pack, game }: { pack: DispatchPack; game: DispatchState }) {
  const [open, setOpen] = useState(false);
  const done = ready(pack, game);
  return (
    <>
      <button
        type="button"
        className="retro-button dp-list-button"
        aria-label={`The adviser’s list, ${done} of ${pack.checks.length} ready`}
        onClick={() => setOpen(true)}
      >
        <ClipboardList className="size-5" aria-hidden />
        <span key={done} className="dp-count">
          {done}/{pack.checks.length}
        </span>
      </button>
      {open && (
        <Sheet onClose={() => setOpen(false)}>
          <DialogTitle className="dp-title">The adviser’s list</DialogTitle>
          <DialogDescription className="dp-text">
            She lands on the evening of Day {pack.days.length} and tests these {pack.checks.length}{" "}
            things. What is not arranged by then goes wrong.
          </DialogDescription>
          <ul className="dp-checks">
            {marks(pack, game).map((m) => (
              <li key={m.id}>
                <MarkSign mark={m.mark} />
                <span className="dp-check-text">
                  <strong>{m.label}</strong>
                  <span>{m.text}</span>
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
        </Sheet>
      )}
    </>
  );
}
