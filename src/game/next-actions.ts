/**
 * What the player can do next, most pressing first. Pure: WhatNow only renders it.
 * Only things the player can really do now are listed, checked against the store's own rules
 * (`checkQueue`), and the order never contradicts the end-of-block confirmation.
 */
import { agendaItems } from "./agenda";
import type { ChapterPack } from "./chapters";
import type { MissionStep } from "./chapters/types";
import { demarches, statusOf, tick } from "./demarche";
import { playerCapacity, playerTime } from "./economy";
import { firstDayChecklist } from "./first-hour";
import { arrivalParts, countNoun, waitingItems, type Waiting } from "./inbox";
import { nextStep, stepContext, stepLabel, stepsOf, stepStatus } from "./mission";
import {
  delegationSucceeds,
  locationStories,
  rememberedStories,
  type PendingDecision,
  type StoryEvent,
} from "./rules";
import { checkQueue, TRAVEL_DP, type GameState } from "./store";

export type ActionTarget =
  | { kind: "event" }
  | { kind: "fax" }
  | { kind: "pc" }
  | { kind: "phone-mail" }
  | { kind: "phone-diary" }
  | { kind: "demarches" }
  | { kind: "tasks"; task: string; worker: string }
  | { kind: "travel"; location: string }
  | { kind: "place" }
  | { kind: "talk"; npc: string }
  | { kind: "end-block" };

export interface NextAction {
  id: string;
  title: string;
  why: string;
  cost?: string | undefined;
  target: ActionTarget;
}

/** Whether a person can be reached in a block. Opening hours plug in here. */
export type Available = (characterId: string, block: number) => boolean;
const always: Available = () => true;

/** Instructions due within this many blocks count as near their deadline. */
const NEAR_DEADLINE = 8;

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const inWords = (n: number) => WORDS[n] ?? String(n);
const plural = (n: number, noun: string) => `${inWords(n)} ${noun}${n === 1 ? "" : "s"}`;

export function dpLeft(g: GameState): number {
  const total = playerCapacity(g.character, g.energy, g.composure, g.alcohol, g.hangover).total;
  return Math.max(0, total - g.pending.reduce((n, p) => n + playerTime(p), 0));
}

export interface MissionPace {
  done: number;
  total: number;
  /** Undone steps whose earliest day has arrived, not counting those awaiting confirmation. */
  ready: number;
  /** Of those, the ones that have been possible since before today. */
  late: number;
  text: string;
}

/** Progress in steps, and whether anything has been left lying since an earlier day. */
export function missionPace(
  g: Pick<GameState, "day" | "missionSteps" | "routeDeliveries">,
  chapter: ChapterPack,
): MissionPace {
  const manifest = chapter.manifest;
  let done = 0;
  let total = 0;
  let ready = 0;
  let late = 0;
  for (const task of Object.keys(manifest.missionTasks))
    for (const step of stepsOf(task, manifest)) {
      total++;
      if (g.missionSteps[task]?.includes(step.id)) done++;
      else if (!g.routeDeliveries[`${task}.${step.id}`] && step.earliestDay <= g.day) {
        ready++;
        if (step.earliestDay < g.day) late++;
      }
    }
  const text =
    done === total
      ? "all done"
      : g.day >= manifest.days
        ? "closed for arrival"
        : late
          ? `${ready} ${ready === 1 ? "step" : "steps"} could be done today`
          : "on track";
  return { done, total, ready, late, text };
}

/** How the player, or a colleague, can do a mission step in this block. */
function stepOption(
  g: GameState,
  chapter: ChapterPack,
  task: string,
  step: MissionStep,
): { self?: number | undefined; worker?: string | undefined } {
  const office = chapter.manifest.officeLocation;
  const source = `You · ${step.label}`;
  let self: number | undefined;
  // Own work needs the office desk, which is shut in the evening.
  if (g.block !== 3) {
    const routes = step.routes ?? [undefined];
    for (const route of routes) {
      const dp = route?.dp ?? step.dp ?? 2;
      const result = checkQueue(g, {
        id: "player-work",
        kind: "work",
        playerSlot: true,
        task,
        step: step.id,
        route: route?.id,
        languageGate: route?.requiresLanguage,
        source,
        text: "",
        effects: {},
        cashCost: 0,
        timeCost: dp,
      });
      if (result.plan) {
        const queued = result.plan.find((p) => p.id === "player-work");
        self = queued ? playerTime(queued) : dp;
        break;
      }
    }
  }
  let worker: string | undefined;
  if (g.block !== 3 && !step.routes)
    worker = chapter.campaign.characters.find(
      (c) =>
        c.location === office &&
        delegationSucceeds(
          c.id,
          task,
          g.colleagues,
          g.relationships,
          undefined,
          g.block,
          step.skill ?? task,
        ) &&
        !!checkQueue(g, {
          id: `work-${c.id}`,
          kind: "work",
          worker: c.id,
          task,
          step: step.id,
          source,
          text: "",
          effects: {},
          timeCost: 0,
        }).plan,
    )?.id;
  return { self, worker };
}

/** Whether any delivery, or the EU coordination before it, can be queued from here. */
function demarcheDoable(g: GameState, chapter: ChapterPack, id: string): boolean {
  const instruction = chapter.demarches.instructions.find((d) => d.id === id);
  if (!instruction) return false;
  const staff = chapter.campaign.characters.filter(
    (c) => c.location === chapter.manifest.officeLocation,
  );
  const kinds: PendingDecision["demarcheRoute"][] = [
    ...instruction.routes.map((r) => r.kind),
    "coordinate",
  ];
  return kinds.some((kind) => {
    const needsWorker = kind === "colleague" || kind === "note";
    return (needsWorker ? staff.map((c) => c.id) : [undefined]).some(
      (worker) =>
        !!checkQueue(g, {
          id: `demarche-${id}`,
          kind: "work",
          source: instruction.subject,
          text: "",
          effects: {},
          demarcheId: id,
          demarcheRoute: kind,
          worker,
          // The board offers to displace routine duties.
          overload: needsWorker,
          languageGate: instruction.routes.find((r) => r.kind === kind)?.requiresLanguage,
        }).plan,
    );
  });
}

function mailActions(
  g: GameState,
  chapter: ChapterPack,
  waiting: Waiting,
  left: number,
  canTravel: boolean,
  urgent: boolean,
): NextAction[] {
  // A reply costs one point, so without one there is nothing to do about mail here.
  if (left < 1) return [];
  const atOffice = g.location === chapter.manifest.officeLocation;
  const picked = (d: "fax" | "pc" | "blackberry") => ({
    urgent: urgent ? waiting[d].urgent : [],
    unread: urgent ? [] : waiting[d].unread,
  });
  const parts = arrivalParts(
    { fax: picked("fax"), pc: picked("pc"), blackberry: picked("blackberry"), invitations: [] },
    atOffice,
  );
  const why = urgent
    ? "Unanswered at the end of this block, it counts as ignored."
    : "No penalty yet, this once.";
  return parts.flatMap((part): NextAction[] => {
    const id = `mail-${urgent ? "due" : "new"}-${part.key}`;
    if (part.key === "invitation") return [];
    if (!part.readable) {
      // Only worth a trip when it would actually be ignored.
      if (!urgent || !canTravel || left < TRAVEL_DP + 1) return [];
      const n = waiting.fax.urgent.length;
      return [
        {
          id,
          title: `Return to the embassy: ${countNoun("fax", n)} from Capital`,
          why: `The fax is read at the embassy. ${why}`,
          cost: `${TRAVEL_DP} DP + 1 per reply`,
          target: { kind: "travel", location: chapter.manifest.officeLocation },
        },
      ];
    }
    return [
      {
        id,
        title: `Read ${part.text}`,
        why,
        cost: "1 DP per reply",
        target: {
          kind: part.key === "fax" ? "fax" : part.key === "pc" ? "pc" : "phone-mail",
        },
      },
    ];
  });
}

export function nextActions(
  g: GameState,
  chapter: ChapterPack,
  available: Available = always,
): NextAction[] {
  if (!g.character || g.ending) return [];
  const manifest = chapter.manifest;
  const office = manifest.officeLocation;
  const atOffice = g.location === office;
  const left = dpLeft(g);
  const blockName = (i: number) => manifest.blocks[i]?.name ?? "";
  const place = (id: string) => chapter.campaign.locations.find((l) => l.id === id)?.name ?? id;
  const canTravel = !g.pending.some(
    (p) => p.location && !p.id.startsWith("travel-") && playerTime(p) > 0,
  );
  const waiting = waitingItems(g, chapter);
  const now = tick(g.day, g.block);
  const events = chapter.campaign.events as StoryEvent[];

  // a. The call or visitor of this block.
  const popups: NextAction[] = [];
  const scheduled = g.events[g.block];
  const event = scheduled && events.find((e) => e.id === scheduled.id);
  if (
    scheduled &&
    !event?.location &&
    !g.completedEvents.includes(scheduled.id) &&
    !g.pending.some((p) => p.eventId === scheduled.id)
  )
    popups.push({
      id: `event-${scheduled.id}`,
      title: `Answer: ${scheduled.title}`,
      why: "Unanswered at the end of this block, it counts as ignored.",
      cost: left ? undefined : "your DP are all planned",
      target: { kind: "event" },
    });

  // b. Whatever else the end of this block would punish.
  const due: NextAction[] = mailActions(g, chapter, waiting, left, canTravel, true);
  for (const invitation of waiting.invitations)
    if (Math.min(...Object.values(invitation.choices).map((c) => c.timeCost)) <= left)
      due.push({
        id: `invitation-${invitation.id}`,
        title: `Reply to the invitation: ${invitation.title}`,
        why: "It is for now. Silence is also a reply, and a worse one.",
        target: { kind: "phone-diary" },
      });

  // e. Instructions near their deadline; one due this block belongs with b.
  const instructions: NextAction[] = [];
  for (const d of [...demarches()].sort(
    (a, b) => tick(a.deadlineDay, a.deadlineBlock) - tick(b.deadlineDay, b.deadlineBlock),
  )) {
    const status = statusOf(d, g.demarches, g.day, g.block);
    const remaining = tick(d.deadlineDay, d.deadlineBlock) - now;
    if (
      (status !== "new" && status !== "in-progress") ||
      g.demarches[d.id]?.deliveryPending ||
      g.pending.some((p) => p.demarcheId === d.id) ||
      remaining < 0 ||
      remaining > NEAR_DEADLINE
    )
      continue;
    const why =
      remaining === 0
        ? "Due this block. After that it is missed."
        : `Due Day ${d.deadlineDay}, ${blockName(d.deadlineBlock)}.`;
    const action: NextAction = {
      id: `demarche-${d.id}`,
      title: `Deliver: ${d.subject}`,
      why,
      target: { kind: "demarches" },
    };
    if (!demarcheDoable(g, chapter, d.id)) {
      const recipient = chapter.campaign.characters.find((c) => c.id === d.recipient);
      if (
        !recipient ||
        recipient.location === g.location ||
        !d.routes.some((r) => r.kind === "self") ||
        !canTravel ||
        left < TRAVEL_DP + 1
      )
        continue;
      action.title = `Go to ${place(recipient.location)}: ${d.subject}`;
      action.cost = `${TRAVEL_DP} DP to travel`;
      action.target = { kind: "travel", location: recipient.location };
    }
    (remaining === 0 ? due : instructions).push(action);
  }

  // c. The first morning's post, which costs nothing yet.
  const unread = mailActions(g, chapter, waiting, left, canTravel, false);

  // d. Mission steps, the longest overdue first.
  const steps: (NextAction & { since: number })[] = [];
  for (const task of Object.keys(manifest.missionTasks)) {
    const step = nextStep(g.missionSteps, task, manifest);
    if (
      !step ||
      stepStatus(stepContext(g, manifest), task, step.id, manifest).state !== "available" ||
      g.routeDeliveries[`${task}.${step.id}`] ||
      g.pending.some((p) => p.task === task && p.step === step.id)
    )
      continue;
    const option = stepOption(g, chapter, task, step);
    // What would be possible at the office, for a player who is elsewhere.
    const atDesk =
      !atOffice && option.self === undefined && !option.worker
        ? stepOption({ ...g, location: office }, chapter, task, step)
        : undefined;
    const label = stepLabel(step, task, g.setbacksApplied, manifest);
    const remaining = stepsOf(task, manifest).filter(
      (s) => !g.missionSteps[task]?.includes(s.id),
    ).length;
    const why =
      `${manifest.missionTasks[task]} needs ${plural(remaining, "more step")} before Day ${manifest.days}.` +
      (step.earliestDay < g.day ? ` Possible since Day ${step.earliestDay}.` : "");
    const base = { id: `step-${task}-${step.id}`, why, since: step.earliestDay };
    if ((atOffice && option.self !== undefined) || option.worker) {
      const self = atOffice ? option.self : undefined;
      steps.push({
        ...base,
        title: `Arrange: ${label}`,
        cost:
          self !== undefined
            ? `${self} DP${option.worker ? ", or send a colleague" : ""}`
            : "a colleague can go, none of your DP",
        target: { kind: "tasks", task, worker: self !== undefined ? "self" : option.worker! },
      });
    } else if (atDesk?.self !== undefined && canTravel && left >= TRAVEL_DP + atDesk.self)
      steps.push({
        ...base,
        title: `Return to the embassy: ${label}`,
        cost: `${TRAVEL_DP + atDesk.self} DP with the trip`,
        target: { kind: "travel", location: office },
      });
  }
  steps.sort((a, b) => a.since - b.since);

  // f. People with business for you, including those who remember what you chose.
  const remembered = new Set(
    rememberedStories(
      g.day,
      g.completedEvents,
      g.storyOutcomes,
      g.storyFlags,
      g.storyFlagDays,
      events,
    )
      .filter((r) => r.ready)
      .map((r) => r.event.id),
  );
  const leads: NextAction[] = locationStories(
    g.day,
    g.completedEvents,
    g.storyOutcomes,
    events,
    g.storyFlags,
    g.storyFlagDays,
  )
    .filter(
      (lead) =>
        (lead.id !== "fuel-quay" || g.storyFlags.includes("fuel-lead")) &&
        !g.pending.some((p) => p.eventId === lead.id) &&
        available(lead.npc, g.block),
    )
    .sort((a, b) => (a.expiresDay ?? manifest.days) - (b.expiresDay ?? manifest.days))
    .flatMap((lead): NextAction[] => {
      const here = lead.location === g.location;
      const need = here ? 1 : TRAVEL_DP + 1;
      if (left < need || (!here && !canTravel)) return [];
      const where = place(lead.location!);
      return [
        {
          id: `lead-${lead.id}`,
          title: `${here ? "Follow up here" : `Go to ${where}`}: ${lead.title}`,
          why: `${remembered.has(lead.id) ? "Something you decided has come back" : "Someone has business with you"} at ${where}.${
            lead.expiresDay !== undefined && lead.expiresDay >= g.day
              ? ` Open until Day ${lead.expiresDay}.`
              : ""
          }`,
          cost: `${need} DP`,
          target: here ? { kind: "place" } : { kind: "travel", location: lead.location! },
        },
      ];
    });

  // g. Day 1: one colleague.
  const talk: NextAction[] = [];
  if (
    g.day === 1 &&
    atOffice &&
    !firstDayChecklist(g, chapter).find((i) => i.id === "colleague")?.done
  ) {
    const person = chapter.campaign.characters.find(
      (c) => c.location === office && available(c.id, g.block),
    );
    if (person)
      talk.push({
        id: `talk-${person.id}`,
        title: `Have a word with ${person.name}`,
        why: "Colleagues know things. Casual replies are free.",
        target: { kind: "talk", npc: person.id },
      });
  }

  const urgent = [...popups, ...due];
  const rest: NextAction[] = [
    ...unread,
    ...steps.map(({ since: _since, ...action }) => action),
    ...instructions,
    ...leads,
    ...talk,
  ];

  // h. Nothing left to spend, or nothing to spend it on.
  if (left === 0 || urgent.length + rest.length === 0) {
    const unanswered =
      waiting.fax.urgent.length +
      waiting.pc.urgent.length +
      waiting.blackberry.urgent.length +
      agendaItems(g, chapter).filter((i) => i.urgent && i.day === g.day && i.block === g.block)
        .length;
    const block = blockName(g.block).toLowerCase();
    urgent.push({
      id: "end-block",
      title: `End the ${block}`,
      why: unanswered
        ? `${plural(unanswered, "matter")} will go unanswered. You will be asked to confirm.`
        : g.day >= manifest.days
          ? `${manifest.missionActor} arrives today. There is nothing else to arrange.`
          : left === 0
            ? "Your DP are all planned. Time does the rest."
            : "Nothing pressing fits the time you have left.",
      target: { kind: "end-block" },
    });
  }
  return [...urgent, ...rest];
}
