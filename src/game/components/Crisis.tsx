import { useEffect, useState } from "react";
import { BellRing, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { stepName } from "../aftermath";
import {
  abandonedBefore,
  activeCrisis,
  ceilings,
  choiceDp,
  crisesOf,
  lossList,
  promotionText,
  rescueCost,
  MAX_RESCUE_DP,
  type CrisisStake,
} from "../crisis";
import { firstName, money } from "../economy";
import { stepDone } from "../mission";
import { campaign, type PendingDecision } from "../rules";
import { checkQueue, useGame } from "../store";
import { Portrait } from "./Portrait";

interface Choice {
  saved: string[];
  favour?: string | undefined;
}
const NONE: Choice = { saved: [] };
const COUNT = ["No", "One", "Two"];

/** A crisis arrives by telephone: three things at risk, and not all of them can be saved. */
export function Crisis() {
  const g = useGame();
  const crisis = activeCrisis(g);
  const answered = g.pending.some((p) => p.crisis);
  const [open, setOpen] = useState(true);
  const [choice, setChoice] = useState<Choice>(NONE);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    setOpen(true);
    setChoice(NONE);
    setNotice("");
  }, [crisis?.id, g.day, g.block]);
  if (!crisis) return null;
  const npc = campaign().characters.find((c) => c.id === crisis.npc);
  const cost = rescueCost(crisis, g.storyFlags);
  const letGo = abandonedBefore(crisis, g.storyFlags);
  const later = crisesOf().some(
    (c) => c.day > crisis.day || (c.day === crisis.day && c.block > crisis.block),
  );
  const caps = ceilings(g.storyFlags);

  const decisionFor = (next: Choice): PendingDecision => ({
    id: `crisis-${crisis.id}`,
    kind: "event",
    source: crisis.title,
    text: crisis.title,
    effects: {},
    crisis: { id: crisis.id, ...next },
  });
  // The same checks the store runs on a click, so a toggle is disabled exactly when it would be refused.
  const reasonFor = (next: Choice) => checkQueue(g, decisionFor(next)).error;
  const without = (id: string): Choice => ({
    saved: choice.saved.filter((s) => s !== id),
    favour: choice.favour === id ? undefined : choice.favour,
  });
  const rescued = (id: string): Choice => ({
    saved: [...without(id).saved, id],
    favour: without(id).favour,
  });
  const byFavour = (id: string): Choice => ({ saved: rescued(id).saved, favour: id });

  const losses = (stake: CrisisStake) => {
    const target = stake.reopen;
    const reopens =
      target &&
      (stepDone(g.missionSteps, target.task, target.step) ||
        g.routeDeliveries[`${target.task}.${target.step}`]);
    return lossList(stake, {
      ceilings: caps,
      name: firstName,
      money,
      reopens: reopens ? stepName(target) : undefined,
      surcharge: later && cost < MAX_RESCUE_DP,
    });
  };
  const names = (keep: boolean) =>
    crisis.stakes
      .filter((s) => choice.saved.includes(s.id) === keep)
      .map((s) => s.label)
      .join("; ");
  const dp = choiceDp(crisis, choice, g.storyFlags);
  const commit = () => {
    if (useGame.getState().queue(decisionFor(choice))) setOpen(false);
    else setNotice(useGame.getState().planError);
  };

  return (
    <>
      {!open && !answered && (
        <Button
          variant="destructive"
          className="interrupt-badge"
          title={crisis.title}
          onClick={() => setOpen(true)}
        >
          <BellRing className="size-5" />
          <span className="sr-only">{crisis.title}</span>
        </Button>
      )}
      <Dialog open={open && !answered} onOpenChange={setOpen}>
        <DialogContent className="retro-builder max-h-[calc(100dvh-5rem)] w-[calc(100%-1rem)] max-w-lg overflow-y-auto bg-card p-0 text-card-foreground">
          <DialogTitle className="retro-titlebar">
            <Phone className="size-5" />
            Phone call · {npc?.name ?? "Unknown caller"}
          </DialogTitle>
          <div className="min-w-0 p-4">
            <div className="flex gap-3">
              {npc && (
                <div className="shrink-0 self-start">
                  <Portrait portrait={npc.portrait} size={72} />
                </div>
              )}
              <div className="min-w-0">
                <h3 className="text-xl text-destructive">{crisis.title}</h3>
                <DialogDescription className="my-2 text-sm text-foreground">
                  {crisis.text}
                </DialogDescription>
              </div>
            </div>
            <p className="text-sm font-bold">You cannot save everything. {cost} DP each.</p>
            {letGo.length > 0 && (
              <p className="text-sm text-destructive">
                {COUNT[cost - 2] ?? cost - 2} more than usual: nobody volunteers after you let{" "}
                {letGo.map((s) => `“${s.label}”`).join(" and ")} go.
              </p>
            )}
            <p className="mt-1 text-xs">A promotion needs: {promotionText(g.meters)}.</p>
            <div className="mt-3 flex flex-col gap-3">
              {crisis.stakes.map((stake) => {
                const chosen = choice.saved.includes(stake.id);
                const favoured = choice.favour === stake.id;
                const paid = chosen && !favoured;
                const reason = paid ? undefined : reasonFor(rescued(stake.id));
                const owed = !!stake.favourFrom && (g.favours.owedToYou[stake.favourFrom] ?? 0) > 0;
                const favourReason = owed && !favoured ? reasonFor(byFavour(stake.id)) : undefined;
                return (
                  <section
                    key={stake.id}
                    aria-label={stake.label}
                    className="border border-border p-2"
                    data-chosen={chosen}
                  >
                    <h4 className="font-bold">{stake.label}</h4>
                    <p className="text-sm">{stake.atRisk}</p>
                    <p className="mt-1 text-xs font-bold">If you let it go:</p>
                    <ul className="talk-changes" data-kind="loss">
                      {losses(stake).map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                    <div className="mt-2 flex flex-col gap-1">
                      <Button
                        variant={paid ? "default" : "outline"}
                        aria-pressed={paid}
                        disabled={!!reason}
                        aria-describedby={reason ? `rescue-reason-${stake.id}` : undefined}
                        className="h-auto whitespace-normal py-1"
                        onClick={() => setChoice(paid ? without(stake.id) : rescued(stake.id))}
                      >
                        {paid ? "✓ Rescuing" : "Rescue"} · {cost} DP
                      </Button>
                      {reason && (
                        <p id={`rescue-reason-${stake.id}`} className="text-xs text-destructive">
                          {reason}
                        </p>
                      )}
                      {owed && (
                        <Button
                          variant={favoured ? "default" : "outline"}
                          aria-pressed={favoured}
                          disabled={!!favourReason}
                          aria-describedby={favourReason ? `favour-reason-${stake.id}` : undefined}
                          className="h-auto whitespace-normal py-1"
                          onClick={() =>
                            setChoice(favoured ? without(stake.id) : byFavour(stake.id))
                          }
                        >
                          {favoured ? "✓ " : ""}Use favour: {stake.favourLabel} · 0 DP
                        </Button>
                      )}
                      {favourReason && (
                        <p id={`favour-reason-${stake.id}`} className="text-xs text-destructive">
                          {favourReason}
                        </p>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
            <div className="mt-3 text-sm" aria-live="polite">
              <p>
                <strong>Saved:</strong> {names(true) || "nothing yet"}
              </p>
              <p>
                <strong>Lost:</strong> {names(false)}
              </p>
            </div>
            <Button className="mt-2 w-full" disabled={!choice.saved.length} onClick={commit}>
              Commit · {dp} DP
            </Button>
            {notice && (
              <p role="alert" className="mt-2 text-sm text-destructive">
                {notice}
              </p>
            )}
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => setOpen(false)}>
              Deal with it later (all lost at block end)
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
