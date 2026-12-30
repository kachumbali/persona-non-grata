import { useState } from "react";
import { Users } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { STAFF_DP } from "../economy";
import { campaign } from "../rules";
import { peopleHere } from "../team";
import { staffStates, type StaffState } from "../staff";
import { useGame } from "../store";
import { useUi } from "../ui";
import { Portrait } from "./Portrait";

/** A colleague's points: one diamond each, full while it is free, and the same in words. */
export function StaffPoints({ state, id }: { state: StaffState; id?: string }) {
  return (
    <span className="staff-points" data-kind={state.kind} id={id}>
      {state.kind !== "off" && state.kind !== "job" && (
        <span className="staff-gems" aria-hidden>
          {Array.from({ length: state.total }, (_, i) => (
            <span key={i} className="hud-gem" data-on={i < state.free} />
          ))}
        </span>
      )}
      <span>{state.word}</span>
    </span>
  );
}

/** In the bottom bar beside the player's own points: what the team has left, and who is free. */
export function StaffButton() {
  const g = useGame();
  const [open, setOpen] = useState(false);
  const states = staffStates(g);
  const left = states.reduce((n, s) => n + s.free, 0);
  const atOffice = g.location === "embassy";
  const here = atOffice ? peopleHere(g).map((c) => c.id) : [];
  const talk = (id: string) => {
    setOpen(false);
    useUi.getState().open("talk", id);
  };
  const go = (target: "team" | "tasks") => {
    setOpen(false);
    useUi.getState().open(target);
  };
  return (
    <>
      <button
        type="button"
        className="hud-slot hud-staff"
        title="Your team: the points your colleagues have left in this part of the day"
        aria-label={`Your team: ${left} points free. See who has time.`}
        onClick={() => setOpen(true)}
      >
        <Users className="size-4" aria-hidden />
        <span className="hud-gem" data-on={left > 0} aria-hidden />
        <span className="font-mono text-lg">{left}</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] max-w-[calc(100vw-1rem)] overflow-y-auto bg-card sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Who has time?</DialogTitle>
            <DialogDescription className="text-left text-foreground">
              {g.block === 3
                ? "It is evening, and your colleagues are off duty. Tomorrow morning they have their points again."
                : `Every colleague has ${STAFF_DP} points in each part of the day. Routine work takes one or two of them. You can use the rest for your tasks.${g.team ? " Whoever goes on a team job leaves the routine work to the others." : ""}`}
            </DialogDescription>
          </DialogHeader>
          {here.length > 0 && <p className="text-sm">Tap a colleague to talk to them.</p>}
          <ul className="staff-list" aria-label="Your team">
            {states.map((state) => {
              const person = campaign().characters.find((c) => c.id === state.id)!;
              const row = (
                <>
                  <Portrait portrait={person.portrait} size={44} />
                  <span className="min-w-0 flex-1">
                    <strong className="block">{person.name}</strong>
                    <span className="block text-sm">{state.detail}</span>
                    {state.canGo && state.kind !== "job" && (
                      <span className="block text-sm font-bold">
                        Can still go on a team job today
                      </span>
                    )}
                  </span>
                  <StaffPoints state={state} id={`points-${state.id}`} />
                </>
              );
              return (
                <li key={state.id}>
                  {here.includes(state.id) ? (
                    <button
                      type="button"
                      className="staff-row"
                      aria-label={`Talk to ${person.name}`}
                      aria-describedby={`points-${state.id}`}
                      onClick={() => talk(state.id)}
                    >
                      {row}
                    </button>
                  ) : (
                    <div className="staff-row">{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
          {atOffice ? (
            <div className="flex flex-wrap gap-2">
              {g.team && (
                <Button className="retro-button" onClick={() => go("team")}>
                  Team jobs
                </Button>
              )}
              <Button className="retro-button" variant="outline" onClick={() => go("tasks")}>
                Give somebody a task
              </Button>
            </div>
          ) : (
            <p className="text-sm">
              You are not at the embassy. You talk to your colleagues and give out tasks there.
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
