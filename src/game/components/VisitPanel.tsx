import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { activeChapter } from "../chapters";
import { stepsDone, stepsOf } from "../mission";
import { missionPace } from "../next-actions";
import { lastDay, missionTasks } from "../rules";
import { useGame } from "../store";
import { MissionSteps } from "./MissionSteps";

/** The mission at a glance: one button in the bottom bar, four bars behind it, details on demand. */
export function VisitPanel() {
  const g = useGame();
  const [open, setOpen] = useState(false);
  const pace = missionPace(g, activeChapter());
  const actor = activeChapter().manifest.missionActor;
  const days = lastDay() - g.day;
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        aria-label={`Ministerial visit · ${pace.done} of ${pace.total} steps · ${pace.text}`}
        data-late={pace.late > 0}
        onClick={() => setOpen(true)}
      >
        Visit {pace.done}/{pace.total}
        {pace.late > 0 && <span aria-hidden>!</span>}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] max-w-[calc(100vw-1rem)] overflow-y-auto bg-card sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {days > 0
                ? `The ${actor} lands in ${days} ${days === 1 ? "day" : "days"}`
                : `The ${actor} lands today`}
            </DialogTitle>
            <DialogDescription>
              {pace.done === pace.total
                ? "Everything is ready. Nobody will believe it."
                : `Four things must be ready: ${pace.text}.`}
            </DialogDescription>
          </DialogHeader>
          <ul className="space-y-3">
            {Object.entries(missionTasks()).map(([task, label]) => {
              const total = stepsOf(task).length;
              const done = stepsDone(g.missionSteps, task);
              return (
                <li key={task} className="flex items-center justify-between gap-3">
                  <span className="font-bold">{label}</span>
                  <span
                    role="img"
                    aria-label={`${done} of ${total} steps done`}
                    className="visit-bar"
                  >
                    {Array.from({ length: total }, (_, i) => (
                      <span key={i} data-on={i < done} />
                    ))}
                  </span>
                </li>
              );
            })}
          </ul>
          <details className="text-sm">
            <summary className="cursor-pointer font-bold">Every step and who can help</summary>
            <div className="mt-2">
              <MissionSteps compact />
            </div>
          </details>
        </DialogContent>
      </Dialog>
    </>
  );
}
