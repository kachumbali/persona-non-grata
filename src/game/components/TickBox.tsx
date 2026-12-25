import type { ReactNode } from "react";

/** The one tick box of the game: a big sunken box, and the whole line can be pressed. */
export function TickBox({
  checked,
  onChange,
  children,
  note,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  /** A smaller second line, for what it costs. */
  note?: string;
}) {
  return (
    <label className="tick-row" data-on={checked}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {children}
        {note && <span className="tick-note">{note}</span>}
      </span>
    </label>
  );
}

/** One choice out of several, in the same style. */
export function TickOne({
  name,
  checked,
  onChange,
  children,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <label className="tick-row" data-on={checked}>
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      <span>{children}</span>
    </label>
  );
}
