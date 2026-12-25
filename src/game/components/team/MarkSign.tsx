import type { Mark } from "../../dispatch/types";

const SIGN: Record<Mark, { sign: string; text: string }> = {
  ok: { sign: "✓", text: "Arranged" },
  odd: { sign: "~", text: "Arranged, more or less" },
  bad: { sign: "✗", text: "Not arranged" },
  open: { sign: "?", text: "Still open" },
};

/** How a line of the adviser’s list stands: a sign for the eye, words for screen readers. */
export function MarkSign({ mark }: { mark: Mark }) {
  return (
    <span className="dp-mark" data-mark={mark} title={SIGN[mark].text}>
      <span aria-hidden>{SIGN[mark].sign}</span>
      <span className="sr-only">{SIGN[mark].text}.</span>
    </span>
  );
}
