import { Button } from "@/components/ui/button";
import { activeChapter } from "../chapters";
import { nextActions, type ActionTarget } from "../next-actions";
import { useGame } from "../store";

const SHOWN = 3;

/** Directly under the header: the most pressing things, each a way straight there. */
export function WhatNow({ onGo }: { onGo: (target: ActionTarget) => void }) {
  const g = useGame();
  const actions = nextActions(g, activeChapter()).slice(0, SHOWN);
  if (!actions.length) return null;
  return (
    <section className="paper what-now mb-2 px-3 py-2" aria-label="What now?">
      <h2 className="text-sm font-bold">What now?</h2>
      <ol className="mt-1 space-y-1">
        {actions.map((action, i) => (
          <li key={action.id}>
            <Button
              variant={i === 0 ? "default" : "outline"}
              className="what-now-item"
              data-primary={i === 0}
              onClick={() => onGo(action.target)}
            >
              <span className="what-now-title">{action.title}</span>
              <span className="what-now-why">
                {action.why}
                {action.cost ? ` (${action.cost})` : ""}
              </span>
            </Button>
          </li>
        ))}
      </ol>
      {g.day === 1 && g.block === 0 && (
        <p className="mt-1 text-xs text-muted-foreground">
          DP are Diplo-Points: your time in this block.
        </p>
      )}
    </section>
  );
}
