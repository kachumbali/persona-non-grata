import { eligible, gateLabel, withInterpreter } from "../character";
import { InterpreterSelect } from "./InterpreterSelect";
import { computeStats } from "../rules";
import { useEffect, useState } from "react";
import { BellRing, DoorOpen, Mail, Phone, Printer, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription } from "@/components/ui/dialog";
import { campaign, type PendingDecision, type StoryChoice, type StoryEvent } from "../rules";
import { checkQueue, useGame } from "../store";
import { capacityLedger, staffDuty } from "../economy";
import { blockEvent } from "../crisis";
import { interruptionView, type InterruptionKind } from "../interruption";
import { Answer, TalkSheet } from "./TalkSheet";

const ICONS: Record<InterruptionKind, typeof Phone> = {
  call: Phone,
  message: Mail,
  person: UserRound,
  visit: DoorOpen,
  door: UserRound,
  fax: Printer,
};

const dpFor = (eventId: string, c: StoryChoice) =>
  c.replace || eventId === "rivalry"
    ? 2
    : c.worker
      ? 0
      : eventId === "invitation" && c.id === "decline"
        ? 0
        : 1;

/**
 * The store's refusal, with a colleague named by first name instead of by id:
 * "anselm's baseline duties conflict" reads "Anselm's baseline duties conflict".
 */
const displayReason = (reason: string | undefined): string | undefined => {
  if (!reason) return reason;
  const person = campaign().characters.find(
    (c) => reason.startsWith(`${c.id}'s `) || reason.startsWith(`${c.id} has `),
  );
  if (!person) return reason;
  const first = person.name.split(" ")[0] ?? person.name;
  return first + reason.slice(person.id.length);
};

/** Story episodes arrive in the main game as a call, a fax or someone at your door. */
export function Interruption() {
  const g = useGame();
  const event = blockEvent(g);
  const answered = !!event && g.pending.some((p) => p.eventId === event.id);
  // The first morning opens on the town: the call rings there instead of covering it.
  const rings = g.day === 1 && g.block === 0;
  const [open, setOpen] = useState(!rings);
  const [notice, setNotice] = useState("");
  const [confirmChoice, setConfirmChoice] = useState<string | null>(null);
  const [interpreter, setInterpreter] = useState("");
  useEffect(() => {
    setOpen(!rings);
    setNotice("");
    setConfirmChoice(null);
  }, [event?.id, g.block, g.day, rings]);
  if (
    !event ||
    (campaign().events as StoryEvent[]).find((entry) => entry.id === event.id)?.location ||
    g.completedEvents.includes(event.id)
  )
    return null;
  const npc = campaign().characters.find((c) => c.id === event.npc);
  // A saved posting holds the event as it was; show the current wording.
  const authored = (campaign().events as StoryEvent[]).find((entry) => entry.id === event.id);
  const view = interruptionView(authored ?? event, npc, g.location, g.block);
  const Icon = ICONS[view.kind];
  const participants = [
    ...new Set(
      event.choices
        .map((c) => c.worker ?? (event.id === "invitation" ? undefined : event.npc))
        .filter(
          (id): id is string =>
            !!id &&
            campaign().characters.some(
              (person) => person.id === id && person.location === "embassy",
            ),
        ),
    ),
  ];
  const ledger = capacityLedger(g.pending, g.block);

  const decisionFor = (c: StoryChoice, overload = false): PendingDecision => ({
    id: `event-${event.id}`,
    kind: "event",
    source: event.title,
    text: c.result ?? "Event resolved.",
    effects: c.effects ?? {},
    eventId: event.id,
    eventChoice: c.id,
    worker: c.worker ?? (event.id === "invitation" ? undefined : event.npc),
    partner: event.id === "rivalry" ? "anselm" : undefined,
    pairTarget: c.pairTarget,
    trust: c.trust,
    pair: c.pair,
    flag: c.flag,
    favour: c.favour,
    teaches: c.teaches,
    score: c.score,
    contact: c.contact,
    contactTrust: c.contactTrust,
    formal: c.formal,
    traitChoice: c.requiresTrait,
    languageGate: c.requiresLanguage,
    interpreter:
      c.requiresLanguage && (g.character?.languages?.[c.requiresLanguage.language] ?? 0) === 0
        ? interpreter || undefined
        : undefined,
    counts: c.counts,
    statDrift: c.statDrift,
    overload,
    playerSlot: c.replace,
    timeCost: dpFor(event.id, c),
  });
  // The same checks the store runs on a click, so an option is disabled exactly when it would be refused.
  const options = event.choices
    .filter((c) =>
      eligible(
        c,
        g.character?.traits ?? [],
        computeStats(g.character?.traits ?? [], g.character?.statDrift),
        g.personnel.reputations,
        withInterpreter(c, g.character?.languages, interpreter),
      ),
    )
    .map((c) => {
      const error = checkQueue(g, decisionFor(c), c.replace).error;
      const allowed = error ? checkQueue(g, decisionFor(c, true), c.replace) : undefined;
      const routineName = error?.match(/^(.+) has routine duties this block\./)?.[1];
      return {
        choice: c,
        routineName: routineName && allowed && !allowed.error ? routineName : undefined,
        reason: displayReason(
          allowed?.error ?? (routineName && allowed && !allowed.error ? undefined : error),
        ),
      };
    });

  const choose = (c: StoryChoice, overload = false) => {
    const ok = useGame.getState().queue(decisionFor(c, overload), c.replace);
    if (ok) setOpen(false);
    else setNotice(useGame.getState().planError);
  };
  return (
    <>
      {!open && !answered && (
        <Button
          variant="destructive"
          className="interrupt-badge"
          title={event.title}
          onClick={() => setOpen(true)}
        >
          <BellRing className="size-5" />
          <span className="sr-only">{event.title}</span>
        </Button>
      )}
      <Dialog open={open && !answered} onOpenChange={setOpen}>
        <TalkSheet
          portrait={npc?.portrait}
          title={npc?.name ?? "Unknown caller"}
          subtitle={
            <>
              <Icon className="inline size-4" aria-hidden /> <span>{view.header}</span>
            </>
          }
        >
          <h3 className="text-lg text-destructive">{event.title}</h3>
          <DialogDescription className="talk-line">{view.text}</DialogDescription>
          <div className="flex flex-col gap-2">
            {event.choices.some((option) => option.requiresLanguage) && (
              <InterpreterSelect value={interpreter} onChange={setInterpreter} />
            )}
            {options.map(({ choice: c, reason, routineName }) => (
              <div key={c.id} className="flex flex-col gap-1">
                <Answer
                  dp={dpFor(event.id, c)}
                  extra={
                    participants.includes(c.worker ?? (event.id === "invitation" ? "" : event.npc))
                      ? " · 2 colleague DP"
                      : ""
                  }
                  disabled={!!reason}
                  aria-describedby={reason ? `option-reason-${c.id}` : undefined}
                  onClick={() => (routineName ? setConfirmChoice(c.id) : choose(c))}
                >
                  {gateLabel(c)}
                  {c.label}
                </Answer>
                {routineName && confirmChoice === c.id && (
                  <div className="px-1 text-sm">
                    <p>
                      {routineName} has routine duties this block. Assign them anyway? This causes
                      fatigue and backlog.
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => choose(c, true)}>
                        Yes, assign
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setConfirmChoice(null)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
                {reason && (
                  <p id={`option-reason-${c.id}`} className="px-1 text-xs text-destructive">
                    {reason}
                  </p>
                )}
              </div>
            ))}
          </div>
          {notice && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {notice}
            </p>
          )}
          {participants.length > 0 && (
            <details className="mt-2 text-xs">
              <summary className="cursor-pointer text-muted-foreground">Workload</summary>
              {participants.map((id) => {
                const row = ledger.find((entry) => entry.id === id);
                const name = campaign().characters.find((person) => person.id === id)?.name ?? id;
                return (
                  <p key={id}>
                    {name}: {staffDuty(id)} · {row?.baseline ?? 0} routine, {row?.used ?? 0}{" "}
                    assigned, {row?.free ?? 0} free staff DP.
                  </p>
                );
              })}
            </details>
          )}
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => setOpen(false)}>
            Deal with it later (ignored at block end)
          </Button>
        </TalkSheet>
      </Dialog>
    </>
  );
}
