import { eligible, gateLabel, withInterpreter } from "../character";
import { TickBox } from "./TickBox";
import { InterpreterSelect } from "./InterpreterSelect";
import { computeStats } from "../rules";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription } from "@/components/ui/dialog";
import { capacityLedger, decisionCash, firstName, money, staffDuty } from "../economy";
import { campaign, locationStories, type PendingDecision, type StoryChoice } from "../rules";
import { peopleHere } from "../team";
import { foresee, useGame } from "../store";
import { Refusal } from "./Refusal";
import { SceneMark } from "./Scene";
import { Answer, TalkSheet } from "./TalkSheet";

/** An active lead is encountered at its location and resolves with the block. */
export function LocationLead() {
  const g = useGame();
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [overload, setOverload] = useState(false);
  const [interpreter, setInterpreter] = useState("");
  const leads = locationStories(
    g.day,
    g.completedEvents,
    g.storyOutcomes,
    campaign().events as import("../rules").StoryEvent[],
    g.storyFlags,
    g.storyFlagDays,
  ).filter(
    (lead) =>
      lead.location === g.location &&
      peopleHere(g).some((person) => person.id === lead.npc) &&
      (lead.id !== "fuel-quay" || g.storyFlags.includes("fuel-lead")),
  );
  const event = leads.find((lead) => lead.id === selectedId) ?? leads[0];
  if (!event) return null;
  const staffIds = [
    ...new Set([
      ...event.choices.flatMap((choice) => (choice.staff ? [choice.staff] : [])),
      ...(campaign().characters.some(
        (person) => person.id === event.npc && person.location === "embassy",
      )
        ? [event.npc]
        : []),
    ]),
  ];
  const npc = campaign().characters.find((c) => c.id === event.npc);
  const queued = g.pending.some((p) => p.eventId === event.id);
  const decisionFor = (choice: StoryChoice): PendingDecision => ({
    id: `event-${event.id}`,
    kind: "event",
    source: event.title,
    text: choice.result ?? "The matter is settled.",
    effects: choice.effects ?? {},
    eventId: event.id,
    eventChoice: choice.id,
    flag: choice.flag,
    favour: choice.favour,
    teaches: choice.teaches,
    score: choice.score,
    contact: choice.contact,
    contactTrust: choice.contactTrust,
    worker: event.npc,
    partner: choice.staff,
    pairTarget: choice.pairTarget,
    formal: choice.formal,
    traitChoice: choice.requiresTrait,
    languageGate: choice.requiresLanguage,
    interpreter:
      choice.requiresLanguage &&
      (g.character?.languages?.[choice.requiresLanguage.language] ?? 0) === 0
        ? interpreter || undefined
        : undefined,
    counts: choice.counts,
    statDrift: choice.statDrift,
    cashCost: choice.cashCost,
    overload,
    trust: choice.trust,
    pair: choice.pair,
    timeCost: 0,
    location: event.location,
  });
  const choose = (choice: StoryChoice) => {
    const ok = g.queue(decisionFor(choice));
    setNotice(
      ok
        ? "Decision scheduled. It takes effect at the end of this block."
        : useGame.getState().planError,
    );
  };
  const hotspot =
    g.location === "embassy"
      ? { left: "38%", top: "5%", width: "20%", height: "16%" }
      : g.location === "eu"
        ? { left: "68%", top: "17%", width: "17%", height: "25%" }
        : g.location === "un"
          ? { left: "69%", top: "19%", width: "17%", height: "27%" }
          : g.location === "pressclub"
            ? { left: "70%", top: "18%", width: "17%", height: "26%" }
            : g.location === "ministry"
              ? { left: "18%", top: "42%", width: "18%", height: "25%" }
              : { left: "73%", top: "39%", width: "14%", height: "25%" };
  return (
    <>
      <button
        type="button"
        className="scene-hotspot"
        style={hotspot}
        onClick={() => {
          setNotice("");
          setOpen(true);
        }}
        aria-label={`Follow up: ${event.title}`}
      >
        {!queued && <SceneMark kind="new" />}
        <span className="map-label">
          {g.location === "ministry"
            ? "Protocol desk"
            : g.location === "pressclub"
              ? "Press board"
              : g.location === "un"
                ? "Programme board"
                : g.location === "eu"
                  ? "Coordination board"
                  : "Follow lead"}
        </span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <TalkSheet portrait={npc?.portrait} title={event.title} subtitle={npc?.name}>
          {leads.length > 1 && (
            <div className="mb-3 flex flex-wrap gap-1" aria-label="Available leads">
              {leads.map((lead) => (
                <Button
                  key={lead.id}
                  size="sm"
                  variant={lead.id === event.id ? "secondary" : "outline"}
                  aria-pressed={lead.id === event.id}
                  onClick={() => {
                    setSelectedId(lead.id);
                    setNotice("");
                    setOverload(false);
                  }}
                >
                  {lead.title}
                </Button>
              ))}
            </div>
          )}
          <DialogDescription className="talk-line">{event.text}</DialogDescription>
          {staffIds.length > 0 && (
            <div className="mb-3 text-xs">
              <details>
                <summary className="cursor-pointer text-muted-foreground">Workload</summary>
                {staffIds.map((id) => {
                  const row = capacityLedger(g.pending, g.block).find((entry) => entry.id === id);
                  const person = campaign().characters.find((entry) => entry.id === id);
                  return (
                    <p key={id}>
                      {person?.name ?? id}: {staffDuty(id)} · {row?.baseline ?? 0} routine,{" "}
                      {row?.used ?? 0} assigned, {row?.free ?? 0} free staff DP.
                    </p>
                  );
                })}
              </details>
              <TickBox checked={overload} onChange={setOverload}>
                Leave the routine work for this (fatigue and backlog)
              </TickBox>
            </div>
          )}
          {queued ? (
            <p role="status">Decision scheduled. It takes effect at the end of this block.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {event.choices.some((option) => option.requiresLanguage) && (
                <InterpreterSelect value={interpreter} onChange={setInterpreter} />
              )}
              {event.choices
                .filter((choice) =>
                  eligible(
                    choice,
                    g.character?.traits ?? [],
                    computeStats(g.character?.traits ?? [], g.character?.statDrift),
                    g.personnel.reputations,
                    withInterpreter(choice, g.character?.languages, interpreter),
                  ),
                )
                .map((choice) => {
                  const cost = decisionCash({
                    id: event.id,
                    kind: "event",
                    source: event.title,
                    text: choice.result ?? "",
                    effects: choice.effects ?? {},
                    cashCost: choice.cashCost,
                  });
                  const { ask, error } = foresee(g, decisionFor(choice));
                  const reason = ask
                    ? "Somebody you need has routine work now. Tick the box above to take them off it."
                    : error;
                  return (
                    <div key={choice.id} className="flex flex-col gap-1">
                      <Answer
                        disabled={!!reason}
                        dp={0}
                        extra={
                          [
                            ...new Set([
                              ...(staffIds.includes(event.npc) ? [event.npc] : []),
                              ...(choice.staff ? [choice.staff] : []),
                            ]),
                          ]
                            .map((id) => ` · ${firstName(id)}: 2 staff DP`)
                            .join("") + (cost > 0 ? ` · ${money(cost)}` : "")
                        }
                        onClick={() => choose(choice)}
                      >
                        {gateLabel(choice)}
                        {choice.label}
                      </Answer>
                      {reason && <p className="px-1 text-sm text-destructive">{reason}</p>}
                    </div>
                  );
                })}
            </div>
          )}
          {notice && !queued && <Refusal>{notice}</Refusal>}
        </TalkSheet>
      </Dialog>
    </>
  );
}
