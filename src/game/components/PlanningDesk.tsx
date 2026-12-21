import { useEffect, useRef, useState } from "react";
import { useUi } from "../ui";
import { activeChapter } from "../chapters";
import { gateLabel, withInterpreter } from "../character";
import { InterpreterSelect } from "./InterpreterSelect";
import { MapPin, Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  blocks,
  campaign,
  hospitalityCost,
  hospitalityScene,
  pairKey,
  socialTrust,
  missionTasks,
  type VisitTask,
} from "../rules";
import { useGame } from "../store";
import { groundworkBy, groundworkDp } from "../groundwork";
import {
  nextStep,
  routeContext,
  routeStatus,
  stepCash,
  stepContext,
  stepLabel,
  stepStatus,
  taskComplete,
  type StepStatus,
} from "../mission";
import { ResourceDesk } from "./ResourceDesk";
import { LanguageExam } from "./LanguageExam";
import { HospitalityScene } from "./HospitalityScene";
import type { HospitalityChoice } from "../chapters/types";
import { BlockAgenda, CommitmentLine } from "./Agenda";
import {
  firstName,
  availableFunds,
  capacityLedger,
  money,
  playerTime,
  playerCapacity,
  staffDuty,
} from "../economy";

export function PlanningDesk() {
  const g = useGame();
  const [task, setTask] = useState<VisitTask>(Object.keys(missionTasks())[0] ?? "");
  const [routeId, setRouteId] = useState("");
  const [worker, setWorker] = useState("self");
  const [partner, setPartner] = useState("");
  const [venue, setVenue] = useState("embassy");
  const [guest, setGuest] = useState("");
  const [drinks, setDrinks] = useState(false);
  const [workDinner, setWorkDinner] = useState(false);
  const [overload, setOverload] = useState(false);
  const [service, setService] = useState<"none" | "express" | "driver">("none");
  const [notice, setNotice] = useState("");
  const [socialResult, setSocialResult] = useState("");
  const [routeInterpreter, setRouteInterpreter] = useState("");
  const [languageTeacher, setLanguageTeacher] = useState("sola");
  const [lessonLanguage, setLessonLanguage] = useState("host");
  useEffect(() => {
    setNotice("");
    setSocialResult("");
  }, [g.block, g.day, guest, venue]);
  const focus = useUi((u) => u.taskFocus);
  const taskSelect = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    if (!focus) return;
    setTask(focus.task);
    setWorker(focus.worker);
    useUi.getState().clearTask();
    window.setTimeout(() => taskSelect.current?.scrollIntoView?.({ block: "center" }), 50);
  }, [focus]);
  const socialFocus = useUi((u) => u.socialFocus);
  const guestSelect = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    if (!socialFocus) return;
    setGuest(socialFocus.guest);
    setVenue(socialFocus.venue);
    useUi.getState().clearSocial();
    window.setTimeout(() => guestSelect.current?.scrollIntoView?.({ block: "center" }), 50);
  }, [socialFocus]);
  const block = blocks()[g.block] ?? blocks()[0];
  const location = campaign().locations.find((l) => l.id === g.location) ?? campaign().locations[0];
  const usedTime = g.pending.reduce((n, p) => n + playerTime(p), 0);
  const officeClosed = g.block === 3 && ["embassy", "ministry", "eu", "un"].includes(g.location);
  const scheduledWork =
    usedTime >= playerCapacity(g.character, g.energy, g.composure, g.alcohol, g.hangover).total;
  const workerLedger = capacityLedger(g.pending, g.block).find((row) => row.id === worker);
  const partnerLedger = capacityLedger(g.pending, g.block).find((row) => row.id === partner);

  const cost = hospitalityCost(venue, guest ? 1 : 0, g.block);
  const socialTime =
    g.block === 0 || g.block === 2
      ? venue === "embassy"
        ? 1
        : 2
      : g.block === 1 && !guest && venue === "embassy"
        ? 1
        : 2;
  const guestPerson = campaign().characters.find((person) => person.id === guest);
  const outing = guest ? hospitalityScene(guest, venue, g.storyFlags) : undefined;
  const step = nextStep(g.missionSteps, task);
  const route =
    step?.routes?.find((r) => r.id === routeId) ?? step?.routes?.find((r) => r.kind === "official");
  const stepState: StepStatus = step
    ? stepStatus(stepContext(g), task, step.id)
    : { state: "done" };
  const stepDp = route?.dp ?? step?.dp ?? 2;
  const fullTime = route ? route.dp : service === "express" ? Math.max(1, stepDp - 1) : stepDp;
  const workTime = step ? groundworkDp(fullTime, g.storyFlags, task, step.id) : fullTime;
  const helper = step ? groundworkBy(g.storyFlags, task, step.id) : undefined;
  const groundwork = `groundwork${helper ? ` with ${firstName(helper)}` : " done"}`;
  const serviceCost = service === "express" ? 250 : service === "driver" ? 150 : 0;
  const addWork = () => {
    if (!location) return;
    const self = worker === "self";
    if (self && officeClosed) {
      setNotice("Official offices are closed. Rest or entertain a contact instead.");
      return;
    }
    if (self && g.location !== "embassy") {
      const ok = g.queue({
        id: "player-work",
        kind: "work",
        playerSlot: true,
        source: location.name,
        text: `${location.work}: useful contacts and commitments secured.`,
        effects: location.effects,
        cashCost: location.cost + serviceCost,
        timeCost: location.id === "golf" ? 2 : service === "driver" ? 1 : 2,
        remainingBlocks: location.id === "golf" ? 2 : undefined,
        location: location.id,
        service: service === "none" ? undefined : service,
        score: 3,
      });
      setNotice(ok ? "Appointment scheduled." : useGame.getState().planError);
      return;
    }
    const name = self
      ? "You"
      : (campaign().characters.find((c) => c.id === worker)?.name ?? worker);
    if (!step || stepState.state !== "available") {
      setNotice(
        step && stepState.state === "blocked"
          ? `${stepLabel(step, task, g.setbacksApplied)}: ${stepState.reason}.`
          : "That arrangement is complete.",
      );
      return;
    }
    const ok = g.queue({
      id: self ? "player-work" : `work-${worker}`,
      kind: "work",
      playerSlot: self,
      worker: self ? undefined : worker,
      partner: self ? undefined : partner || undefined,
      task,
      step: step.id,
      route: route?.id,
      languageGate: route?.requiresLanguage,
      interpreter:
        route?.requiresLanguage &&
        (g.character?.languages?.[route.requiresLanguage.language] ?? 0) === 0
          ? routeInterpreter || undefined
          : undefined,
      source: `${name} · ${stepLabel(step, task, g.setbacksApplied)}`,
      text: `${name} secured written confirmation: ${stepLabel(step, task, g.setbacksApplied)}.`,
      effects: { confidence: 3 },
      // The step's own cost is added by the store and drawn from the mission reserve.
      cashCost: self && !route ? serviceCost : 0,
      service: self && !route && service === "express" ? "express" : undefined,
      timeCost: self ? workTime : 0,
      overload,
      score: 2,
      trust: 1,
    });
    setNotice(
      ok ? "Assignment scheduled. Results arrive next round." : useGame.getState().planError,
    );
  };
  const queueSocial = (choice?: HospitalityChoice) => {
    const trust = socialTrust(guest, venue, workDinner && g.block === 3);
    const name = guestPerson?.name;
    const venueName = campaign().venues.find((item) => item.id === venue)?.name;
    const ok = g.queue({
      id: "social",
      kind: "social",
      source: block.social,
      text: guest
        ? `${block.social} with ${name} at ${venueName}: ${choice?.result ?? (trust > 0 ? "a warmer relationship" : "an uncomfortable outing")}. Hospitality cost ${money(cost)}.`
        : `${block.social} alone. Some welcome quiet.`,
      effects: {},
      cashCost: cost,
      timeCost: socialTime,
      venue,
      socialScene: outing && choice ? { scene: outing.scene.id, choice: choice.id } : undefined,
      flag: choice?.flag,
      teaches: choice?.teaches,
      drinks: venue !== "embassy" && drinks,
      overload,
      worker: guest || undefined,
      trust,
      energy: g.block === 1 || g.block === 3 ? 12 : 5,
      composure: guest ? 2 : 8,
    });
    setSocialResult(ok && choice ? choice.result : "");
    setNotice(
      ok
        ? choice
          ? `Outing scheduled: ${socialTime} DP and ${money(cost)}. The reply adds no DP.`
          : "Social occasion scheduled."
        : useGame.getState().planError,
    );
  };
  return (
    <section aria-label="Daily planning" className="mb-4 border-y-2 border-border bg-card">
      <div className="retro-titlebar flex-wrap justify-between">
        <h2>Daily Diary · {block.name}</h2>
        <span className="font-mono">
          Mission Standing {g.score} · Available {money(availableFunds(g.economy, g.pending))}
        </span>
      </div>
      <p className="border-b border-border px-3 py-2 text-sm text-muted-foreground">
        Choose mission work for yourself or a colleague, and arrange hospitality around the fixed
        social times. Assignments resolve together when the block ends; staff capacity and available
        funds are checked before anything is committed.
      </p>
      <ResourceDesk />
      <div className="grid border-b border-border sm:grid-cols-4">
        {blocks().map((b, i) => (
          <div
            key={b.name}
            className={`border-r border-border px-3 py-2 ${g.block === i ? "bg-accent text-accent-foreground" : "text-muted-foreground"}`}
          >
            <strong>
              {i + 1}. {b.name}
            </strong>
            <div className="text-xs">
              {b.social} {i < g.block ? "· completed" : i === g.block ? "· planning" : "· upcoming"}
            </div>
          </div>
        ))}
      </div>
      {g.report.length > 0 && (
        <div className="border-b border-border bg-muted p-3" aria-label="Round results">
          <h3 className="text-xl">Situation report · previous round</h3>
          <ul className="mt-1 space-y-1 text-sm">
            {g.report.map((r, i) => (
              <li key={i}>• {r.text}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid gap-0 lg:grid-cols-[1.1fr_1fr]">
        <div className="min-w-0 border-b border-border lg:border-b-0 lg:border-r">
          <div className="space-y-2 p-3">
            <h3 className="flex items-center gap-2 text-xl">
              <MapPin className="size-4" />
              {location?.name}
            </h3>
            <BlockAgenda index={g.block} />
          </div>
        </div>
        <div className="min-w-0 p-3">
          <h3 className="mb-2 text-xl">Activity & delegation</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-sm">
              Owner
              <select
                aria-label="Assignment owner"
                value={worker}
                onChange={(e) => {
                  setWorker(e.target.value);
                  if (e.target.value === partner || e.target.value === "self") setPartner("");
                }}
                className="mt-1 w-full border border-input bg-muted p-2"
              >
                <option value="self">Do it myself</option>
                {campaign()
                  .characters.filter((c) => c.location === "embassy")
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
            {(worker !== "self" || g.location === "embassy") && (
              <label className="text-sm">
                Visit arrangement
                <select
                  ref={taskSelect}
                  aria-label="Visit arrangement"
                  value={task}
                  onChange={(e) => setTask(e.target.value as VisitTask)}
                  className="mt-1 w-full border border-input bg-muted p-2"
                >
                  {(Object.entries(missionTasks()) as [VisitTask, string][]).map(([id, label]) => {
                    const next = nextStep(g.missionSteps, id);
                    const state = next ? stepStatus(stepContext(g), id, next.id) : undefined;
                    return (
                      <option key={id} value={id}>
                        {label}
                        {taskComplete(g.missionSteps, id) ? " ✓" : ""}
                        {next && state?.state === "blocked" ? ` (${state.reason})` : ""}
                      </option>
                    );
                  })}
                </select>
              </label>
            )}
            {worker === "self" && g.location !== "embassy" && (
              <p className="self-end text-sm">Local appointment: {location?.work}.</p>
            )}
            {worker === "self" && step?.routes?.some((item) => item.requiresLanguage) && (
              <InterpreterSelect value={routeInterpreter} onChange={setRouteInterpreter} />
            )}
            {(worker !== "self" || g.location === "embassy") && step?.routes && (
              <label className="text-sm sm:col-span-2">
                Route
                <select
                  aria-label="Mission route"
                  className="mt-1 w-full border border-input bg-muted p-2"
                  value={route?.id ?? ""}
                  onChange={(e) => setRouteId(e.target.value)}
                >
                  {step.routes.map((item) => {
                    const ctx = routeContext(g, task, step.id);
                    ctx.languages = withInterpreter(item, ctx.languages, routeInterpreter);
                    const state = routeStatus(item, ctx);
                    const text =
                      state.state === "undiscovered" ? "?" : `${gateLabel(item)}${item.label}`;
                    const detail =
                      state.state === "available"
                        ? `${groundworkDp(item.dp, g.storyFlags, task, step.id)} DP · ${money(item.cash)} · ${item.days} ${item.days === 1 ? "day" : "days"}`
                        : state.state === "blocked"
                          ? state.reason
                          : state.state;
                    return (
                      <option key={item.id} value={item.id} disabled={state.state !== "available"}>
                        {text} · {detail}
                      </option>
                    );
                  })}
                </select>
              </label>
            )}
            {(worker !== "self" || g.location === "embassy") && (
              <p className="text-xs sm:col-span-2" aria-label="Next step">
                {step ? (
                  <>
                    <strong>Next step:</strong> {stepLabel(step, task, g.setbacksApplied)} ·{" "}
                    {stepState.state === "blocked"
                      ? stepState.reason
                      : `${
                          worker !== "self"
                            ? "colleague with the skill"
                            : workTime < fullTime
                              ? `${fullTime} → ${workTime} DP · ${groundwork}`
                              : `${workTime} DP`
                        }${
                          (route?.cash ?? stepCash(step, task, g.setbacksApplied))
                            ? ` · ${money(route?.cash ?? stepCash(step, task, g.setbacksApplied))} from ${route?.fromGeneralFunds ? "general funds" : "the mission reserve"}`
                            : ""
                        }`}
                    {step.routes && worker !== "self" ? " · Choose Do it myself for a route." : ""}
                    {stepState.state === "available" && stepState.hint
                      ? ` · ${stepState.hint}`
                      : ""}
                  </>
                ) : (
                  "Every step of this arrangement is done."
                )}
              </p>
            )}
            {worker !== "self" && (
              <label className="text-sm sm:col-span-2">
                Cooperate with
                <select
                  aria-label="Assignment partner"
                  value={partner}
                  onChange={(e) => setPartner(e.target.value)}
                  className="mt-1 w-full border border-input bg-muted p-2"
                >
                  <option value="">Work independently</option>
                  {campaign()
                    .characters.filter((c) => c.location === "embassy" && c.id !== worker)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} · cooperation {g.relationships[pairKey(worker, c.id)] ?? 50}
                      </option>
                    ))}
                </select>
              </label>
            )}
          </div>
          {worker !== "self" && (
            <p className="my-2 text-xs">
              {g.block === 3
                ? "Off duty."
                : `Routine: ${staffDuty(worker)} (${workerLedger?.baseline ?? 0} DP); ${workerLedger?.used ?? 0} DP already planned; ${workerLedger?.free ?? 0} DP free. A 2-DP assignment may displace routine work.`}{" "}
              Expertise:{" "}
              {campaign()
                .characters.find((c) => c.id === worker)
                ?.skills.map((sk) => missionTasks()[sk as VisitTask])
                .join(", ") || "No visit specialism"}
              .{" "}
              {partner &&
                `Partner expertise: ${
                  campaign()
                    .characters.find((c) => c.id === partner)
                    ?.skills.map((sk) => missionTasks()[sk as VisitTask])
                    .join(", ") || "No visit specialism"
                }. Either colleague can supply the needed expertise; both need trust 25+, fatigue below 80 and cooperation 25+. Each uses 2 staff DP.`}{" "}
              {g.block === 3
                ? "Off duty — no evening assignments."
                : "Assignments compete with baseline duties."}
            </p>
          )}
          {worker !== "self" && partner && g.block !== 3 && (
            <p className="my-2 text-xs">
              Partner routine: {staffDuty(partner)} ({partnerLedger?.baseline ?? 0} DP);{" "}
              {partnerLedger?.used ?? 0} DP already planned; {partnerLedger?.free ?? 0} DP free.
              Both colleagues accrue fatigue from the assignment.
            </p>
          )}
          <div className="my-3 flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={overload}
                onChange={(e) => setOverload(e.target.checked)}
              />
              Displace baseline duties (fatigue & backlog)
            </label>
            {worker === "self" && !(route && g.location === "embassy") && (
              <label>
                Service
                <select
                  aria-label="Time-saving service"
                  className="ml-2 border border-input bg-muted p-1"
                  value={service}
                  onChange={(e) => setService(e.target.value as "none" | "express" | "driver")}
                >
                  <option value="none">Standard · 2 DP</option>
                  <option value="express" disabled={g.location !== "embassy"}>
                    Express paperwork · 1 DP + ƒ250
                  </option>
                  <option
                    value="driver"
                    disabled={g.location === "embassy" || g.location === "golf"}
                  >
                    Driver & light work · 1 DP + ƒ150
                  </option>
                </select>
              </label>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              onClick={addWork}
              disabled={
                (worker === "self" &&
                  g.location === "embassy" &&
                  stepState.state !== "available") ||
                (worker !== "self" && stepState.state !== "available") ||
                (worker === "self"
                  ? scheduledWork || officeClosed || (g.block === 3 && g.location === "golf")
                  : g.block === 3)
              }
            >
              <Plus className="size-4" />
              {worker === "self" && g.location !== "embassy"
                ? `${location?.work} · ${location?.id === "golf" ? "4 DP / two blocks" : service === "driver" ? "1 DP" : "2 DP"} · ${money((location?.cost ?? 0) + serviceCost)}`
                : `Schedule assignment · ${worker === "self" ? workTime : 2} DP`}
            </Button>
            <Button
              variant="outline"
              disabled={scheduledWork}
              onClick={() => {
                const ok = g.queue({
                  id: "rest",
                  kind: "work",
                  timeCost: 1,
                  source: "Personal time",
                  text: "A quiet break restores your energy and composure.",
                  effects: { sanity: 2 },
                  energy: 20,
                  composure: 15,
                });
                setNotice(ok ? "Rest scheduled." : useGame.getState().planError);
              }}
            >
              Take personal time · 1 DP
            </Button>
          </div>
          <div className="mt-4 border-t border-border pt-3">
            <h3 className="text-xl">Language lesson</h3>
            <p className="text-sm">Personal funds: {money(g.personalFunds)}. Lessons take 1 DP.</p>
            <select
              aria-label="Lesson language"
              value={lessonLanguage}
              onChange={(event) => setLessonLanguage(event.target.value)}
              className="mt-2 mr-2 border border-input bg-muted p-2"
            >
              <option value="host">{activeChapter().manifest.hostLanguage?.name}</option>
              <option value="communique">Communiqué</option>
            </select>
            <select
              aria-label="Language teacher"
              value={languageTeacher}
              onChange={(event) => setLanguageTeacher(event.target.value)}
              className="mt-2 border border-input bg-muted p-2"
            >
              {(activeChapter().manifest.hostLanguage?.teachers ?? [])
                .filter((teacher) => teacher.id !== "fixer")
                .map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacher.name} · {teacher.fee ? money(teacher.fee) : "free"}
                  </option>
                ))}
            </select>
            <Button
              className="ml-2"
              variant="outline"
              onClick={() => {
                const teacher = activeChapter().manifest.hostLanguage?.teachers?.find(
                  (item) => item.id === languageTeacher,
                );
                if (!teacher) return;
                const ok = g.queue({
                  id: "language-lesson",
                  kind: "dialogue",
                  source: `Language lesson with ${teacher.name}`,
                  text: `You study ${lessonLanguage === "host" ? activeChapter().manifest.hostLanguage?.name : "Communiqué"}.`,
                  effects: {},
                  timeCost: 1,
                  worker: teacher.character,
                  trust: teacher.character ? 1 : undefined,
                  overload,
                  languageLesson: teacher.id,
                  lessonLanguage:
                    lessonLanguage === "host"
                      ? activeChapter().manifest.hostLanguage?.id
                      : lessonLanguage,
                });
                setNotice(ok ? "Language lesson scheduled." : useGame.getState().planError);
              }}
            >
              Schedule lesson · 1 DP
            </Button>
          </div>
          <LanguageExam />
          <div className="mt-4 border-t border-border pt-3">
            <h3 className="text-xl">{block.social} · whom will you invite?</h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <select
                ref={guestSelect}
                aria-label="Social guest"
                className="w-full border border-input bg-muted p-2 text-sm"
                value={guest}
                onChange={(e) => setGuest(e.target.value)}
              >
                <option value="">Alone</option>
                {campaign().characters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Social venue"
                className="w-full border border-input bg-muted p-2 text-sm"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
              >
                {campaign().venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} · {v.cost ? `${money(v.cost)} / person` : "staff provisions"}
                  </option>
                ))}
              </select>
            </div>
            <p className="mt-2 text-xs">
              {campaign().venues.find((v) => v.id === venue)?.description}
            </p>
            {guest && (
              <p className="mt-1 text-xs">
                Likes:{" "}
                {campaign()
                  .characters.find((c) => c.id === guest)
                  ?.likes.join(", ")}{" "}
                · Dislikes:{" "}
                {campaign()
                  .characters.find((c) => c.id === guest)
                  ?.dislikes.join(", ")}
              </p>
            )}
            {venue !== "embassy" && (
              <label className="my-2 flex gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={drinks}
                  onChange={(e) => setDrinks(e.target.checked)}
                />
                Drink alcohol (can reduce DP in later blocks; liver affects tolerance)
              </label>
            )}
            {g.block === 3 && (
              <label className="my-2 flex gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={workDinner}
                  onChange={(e) => setWorkDinner(e.target.checked)}
                />
                Discuss work at dinner (colleagues resent overtime)
              </label>
            )}
            {outing && guestPerson ? (
              <HospitalityScene
                view={outing}
                name={guestPerson.name}
                portrait={guestPerson.portrait}
                dp={socialTime}
                cost={money(cost)}
                result={socialResult}
                onChoose={queueSocial}
              />
            ) : (
              <Button
                className="mt-2 h-auto whitespace-normal py-2"
                variant="outline"
                onClick={() => queueSocial()}
              >
                <Users className="size-4" />
                {guest
                  ? `Invite · ${socialTime} DP · ${money(cost)}`
                  : `Eat / drink alone · ${socialTime} DP · ${money(cost)}`}
              </Button>
            )}
          </div>
        </div>
      </div>
      <div className="border-t-2 border-border p-3">
        <h3 className="text-xl">Committed this round</h3>
        {g.pending.length === 0 && (
          <p className="my-2 text-sm text-muted-foreground">
            No commitments. An empty block becomes unallocated time.
          </p>
        )}
        <ul className="my-2 space-y-2">
          {g.pending.map((p) => (
            <li
              key={p.id}
              className="flex items-center justify-between gap-2 border-b border-border pb-1 text-sm"
            >
              <span>
                <CommitmentLine decision={p} />
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove ${p.source}`}
                title="Remove commitment"
                onClick={() => {
                  g.removeDecision(p.id);
                  if (p.kind === "social") {
                    setSocialResult("");
                    setNotice("Social occasion removed from this block.");
                  }
                }}
              >
                <Trash2 className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
        {notice && (
          <p role="status" className="mb-2 text-sm text-primary">
            {notice}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono">
            Energy {g.energy} · Composure {g.composure} · {g.events.length}{" "}
            {g.events.length === 1 ? "story episode" : "story episodes"} today
          </span>
          <span className="text-xs">End the block from the bottom bar.</span>
        </div>
      </div>
    </section>
  );
}
