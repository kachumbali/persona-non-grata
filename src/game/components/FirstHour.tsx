import { useEffect, useRef, useState } from "react";
import { activeChapter } from "../chapters";
import { CHECKLIST_HEADING, firstDayChecklist, showChecklist } from "../first-hour";
import { useGame } from "../store";
import { Button } from "@/components/ui/button";

const DONE_LINE = "Five of five. Personnel has been informed and is unmoved.";

/**
 * Day 1 only: one line with the progress, opening to five that tick themselves off. It lives in the
 * opened "What now?" list, but keeps count while that is shut.
 */
export function FirstDayChecklist({ hidden = false }: { hidden?: boolean }) {
  const g = useGame();
  const [expanded, setExpanded] = useState(false);
  const visible = showChecklist(g);
  const items = visible ? firstDayChecklist(g, activeChapter()) : [];
  const done = items.filter((item) => item.done).length;
  const finished = visible && done === items.length;
  // A finished list says so for the rest of the block, then goes for good.
  const finishedIn = useRef<string | null>(null);
  const now = `${g.day}:${g.block}`;
  const dismiss = g.dismissChecklist;
  useEffect(() => {
    if (finished) finishedIn.current ??= now;
    if (finishedIn.current && finishedIn.current !== now) {
      finishedIn.current = null;
      dismiss();
    }
  }, [finished, now, dismiss]);
  if (!visible) return null;
  return (
    <section
      className="border-t border-border px-1 pt-1 text-sm"
      aria-label="First-day checklist"
      hidden={hidden}
    >
      <div className="flex items-center justify-between gap-2">
        {finished ? (
          <p role="status" className="font-bold">
            {DONE_LINE}
          </p>
        ) : (
          <button
            type="button"
            className="min-h-8 text-left font-bold"
            title={CHECKLIST_HEADING}
            aria-expanded={expanded}
            aria-controls="first-day-list"
            onClick={() => setExpanded(!expanded)}
          >
            First day: {done} of {items.length} done {expanded ? "▴" : "▾"}
          </button>
        )}
        <Button size="sm" variant="ghost" onClick={dismiss}>
          Dismiss
        </Button>
      </div>
      {!finished && (
        <ul id="first-day-list" className="mt-1 space-y-0.5" hidden={!expanded}>
          {items.map((item) => (
            <li
              key={item.id}
              data-done={item.done}
              className={item.done ? "text-muted-foreground" : ""}
            >
              <span aria-hidden>{item.done ? "[x]" : "[ ]"}</span>{" "}
              <span className="sr-only">{item.done ? "Done: " : "To do: "}</span>
              {item.label}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
