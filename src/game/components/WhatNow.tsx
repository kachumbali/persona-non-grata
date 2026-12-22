import { useState } from "react";
import { ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { activeChapter } from "../chapters";
import { nextActions, type ActionTarget } from "../next-actions";
import { useGame } from "../store";
import { FirstDayChecklist } from "./FirstHour";

const SHOWN = 3;

/** Over the picture: the most pressing thing in one line, a way straight there, the rest on demand. */
export function WhatNow({ onGo }: { onGo: (target: ActionTarget) => void }) {
  const g = useGame();
  const [open, setOpen] = useState(false);
  const actions = nextActions(g, activeChapter()).slice(0, SHOWN);
  const [first, ...rest] = actions;
  if (!first) return null;
  const go = (target: ActionTarget) => {
    setOpen(false);
    onGo(target);
  };
  const why = (action: (typeof actions)[number]) =>
    `${action.why}${action.cost ? ` (${action.cost})` : ""}`;
  return (
    <section className="what-now" aria-label="What now?">
      <div className="flex">
        <Button
          variant={first.target.kind === "event" ? "destructive" : "default"}
          className="what-now-first"
          data-primary
          data-target={first.target.kind}
          title={why(first)}
          onClick={() => go(first.target)}
        >
          <span>{first.title}</span>
          <ArrowRight className="size-4" />
        </Button>
        <Button
          variant="outline"
          className="h-auto min-h-11 w-11 px-0"
          aria-expanded={open}
          aria-label={open ? "Hide the list" : "More to do"}
          onClick={() => setOpen(!open)}
        >
          {open ? <ChevronUp /> : <ChevronDown />}
        </Button>
      </div>
      <div className="what-now-more" hidden={!open}>
        <p className="what-now-why">{why(first)}</p>
        {rest.length > 0 && (
          <ol className="space-y-1">
            {rest.map((action) => (
              <li key={action.id}>
                <Button
                  variant="outline"
                  className="what-now-item"
                  data-primary={false}
                  onClick={() => go(action.target)}
                >
                  <span className="font-bold">{action.title}</span>
                  <span className="what-now-why">{why(action)}</span>
                </Button>
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className={open ? "what-now-more" : undefined}>
        <FirstDayChecklist hidden={!open} />
      </div>
    </section>
  );
}
