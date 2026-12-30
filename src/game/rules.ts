import type { ChoiceGate } from "./character";
import { activeChapter } from "./chapters";
import type { ChapterManifest, EndingText, HospitalityScene } from "./chapters/types";
import traitsData from "./data/traits.json";
import quirksData from "./data/earned-quirks.json";
import { relationshipState, type RelationshipState } from "./relationships";

export type MeterKey = "confidence" | "goodwill" | "morale" | "sanity";
export type StatKey = "gravitas" | "charm" | "stamina" | "deniability" | "liver";
export type Action = "reply" | "delegate" | "forward" | "note" | "replyall" | "trait";
export type Meters = Record<MeterKey, number>;

/** A mission task id; the active chapter defines which exist (today's visit tasks). */
export type MissionTask = string;
export type VisitTask = MissionTask;
export type VisitStatus = Partial<Record<MissionTask, boolean>>;
export const missionTasks = (): Record<MissionTask, string> =>
  activeChapter().manifest.missionTasks;
export type Effects = Partial<Meters> & { budget?: number };
export interface Outcome extends ChoiceGate {
  text: string;
  label?: string;
  effects: Effects;
  /** Confirms one step of a mission task, written "task.step". */
  confirmsStep?: string;
  formal?: boolean;
  favour?: { character: string; delta: number };
  teaches?: string;
  counts?: string[];
  statDrift?: { stat: StatKey; delta: number };
}
export interface GoodwillChange {
  day: number;
  time: number;
  source: string;
  kind: "Decision" | "Missed instruction" | "Outcome";
  text: string;
  before: Pick<Meters, "confidence" | "goodwill">;
  after: Pick<Meters, "confidence" | "goodwill">;
}
export function recordGoodwillChange(
  before: Meters,
  after: Meters,
  details: Omit<GoodwillChange, "before" | "after">,
): GoodwillChange {
  return {
    ...details,
    before: { confidence: before.confidence, goodwill: before.goodwill },
    after: { confidence: after.confidence, goodwill: after.goodwill },
  };
}
export function visitReady(
  visit: VisitStatus,
  tasks: Record<string, string> = missionTasks(),
): boolean {
  return Object.keys(tasks).every((key) => visit[key] === true);
}
export function goodwillRisk(value: number): "critical" | "warning" | "stable" {
  return value <= 10 ? "critical" : value <= 25 ? "warning" : "stable";
}
export interface Email {
  id: string;
  day: number;
  time: number;
  from: string;
  subject: string;
  body: string;
  options: Partial<Record<Action, Outcome>>;
  ignore: Outcome;
  demarcheId?: string;
  issuedBlock?: number;
}
export interface Trait {
  id: string;
  name: string;
  cost: number;
  desc: string;
  plays: string;
  stats: Partial<Record<StatKey, number>>;
}

export const emails = (): Email[] => [
  ...activeChapter().emails,
  ...activeChapter().demarches.instructions.map((d): Email => ({
    id: `demarche-fax-${d.id}`,
    day: d.issuedDay,
    time: d.issuedMinute ?? activeChapter().manifest.blocks[d.issuedBlock]?.time ?? 480,
    issuedBlock: d.issuedBlock,
    demarcheId: d.id,
    from: "Capital · Directorate of Instructions",
    subject: d.subject,
    body: `${d.instruction}\n\nDeadline: Day ${d.deadlineDay}, ${activeChapter().manifest.blocks[d.deadlineBlock]?.name ?? "office hours"}. The démarche board holds the talking points.`,
    options: { note: { text: "The instruction remains on the démarche board.", effects: {} } },
    ignore: { text: "The instruction remains on the démarche board.", effects: {} },
  })),
];
/** Capital's instructions only arrive on the secure fax in the embassy office. */
export const isFax = (from: string) => from.startsWith("Capital");

/** Mail that is never marked ignored at the end of a block: démarche notices and system reports. */
export const neverIgnored = (e: { id: string; demarcheId?: string | undefined }) =>
  !!e.demarcheId || e.id.startsWith("language-exam-result-") || e.id.startsWith("tutor-quit-");

let firstDayRulesOff = false;
/** Test and simulation only: switch the gentler first day (grace and halved first penalty) off. */
export function setFirstDayGraceOffForTests(off: boolean): void {
  firstDayRulesOff = off;
}
/** The chapter's first-day rule, unless a test has switched it off. */
export const firstDayGrace = () =>
  firstDayRulesOff ? undefined : activeChapter().manifest.firstDayGrace;

/** True while a piece of mail is still inside the first-day grace period (so it cannot be ignored yet). */
export function inFirstDayGrace(
  mail: { day: number; from: string },
  day: number,
  block: number,
  grace = firstDayGrace(),
): boolean {
  return (
    !!grace &&
    mail.day === grace.day &&
    mail.from.startsWith(grace.from) &&
    day === grace.day &&
    block < grace.untilBlock
  );
}

/** Halve the penalties of the first ignored mail of a posting (rounded towards zero). */
export function halveFirstPenalty(effects: Effects): Effects {
  return Object.fromEntries(
    Object.entries(effects).map(([key, value]) => [
      key,
      value < 0 ? Math.trunc(value / 2) || 0 : value,
    ]),
  ) as Effects;
}
export const TRAITS = traitsData as Trait[];

export const DAY_START = 8 * 60;
export const DAY_END = 18 * 60;
export const lastDay = (): number => activeChapter().manifest.days;
export const TRAIT_POINTS = 3;
export const ESCALATE_AFTER = 150; // game minutes before an unanswered email escalates
export const MINUTES_PER_SECOND = 6.5; // at 1x
export const startMeters = (): Meters => ({ ...activeChapter().manifest.startMeters });

export const ACTION_LABELS: Record<Action, string> = {
  reply: "Reply",
  delegate: "Delegate",
  forward: "Forward to Capital",
  note: "Take Note",
  replyall: "Reply All",
  trait: "Special response",
};

export const clamp = (n: number) => Math.max(0, Math.min(100, n));

/** Measurement only: sees each meter change with the amount asked for and the amount the cap let through. */
let capObserver: ((key: MeterKey, asked: number, applied: number) => void) | null = null;
export function setCapObserver(observer: typeof capObserver): void {
  capObserver = observer;
}

/** `ceilings` are the highest values the meters can reach (crisis scars); absent means 100. */
export function applyEffects(m: Meters, e: Partial<Meters>, ceilings?: Partial<Meters>): Meters {
  const out = { ...m };
  for (const k of Object.keys(m) as MeterKey[]) {
    const next = Math.min(clamp(out[k] + (e[k] ?? 0)), ceilings?.[k] ?? 100);
    if (capObserver && e[k]) capObserver(k, e[k], next - out[k]);
    out[k] = next;
  }
  return out;
}

/** Points left: you get TRAIT_POINTS, positive traits cost points, negative ones refund them. */
export function pointsLeft(traitIds: string[]): number {
  return (
    TRAIT_POINTS - traitIds.reduce((s, id) => s + (TRAITS.find((t) => t.id === id)?.cost ?? 0), 0)
  );
}

export function computeStats(
  traitIds: string[],
  drift: Partial<Record<StatKey, number>> = {},
): Record<StatKey, number> {
  const s: Record<StatKey, number> = {
    gravitas: 3,
    charm: 3,
    stamina: 3,
    deniability: 3,
    liver: 3,
  };
  for (const id of traitIds) {
    const t = [...TRAITS, ...quirksData].find((x) => x.id === id);
    if (t)
      for (const k of Object.keys(t.stats) as StatKey[])
        s[k] = Math.max(0, s[k] + ((t.stats as Partial<Record<StatKey, number>>)[k] ?? 0));
  }
  for (const key of Object.keys(drift) as StatKey[])
    s[key] = Math.max(0, s[key] + (drift[key] ?? 0));
  return s;
}

export const absTime = (day: number, minute: number) => day * 10000 + minute;

export function formatClock(minute: number) {
  const h = Math.floor(minute / 60),
    m = Math.floor(minute % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export type Ending = string;
export const endings = (): Record<Ending, EndingText> => activeChapter().manifest.endings;

/**
 * Game over early if an early rule matches (a meter at zero); otherwise judged on the final day.
 * The chapter's ordered endingRules decide; the first matching rule wins.
 */
export function pickEnding(
  m: Meters,
  finalDay: boolean,
  visit: VisitStatus = {},
  manifest: ChapterManifest = activeChapter().manifest,
): Ending | null {
  for (const rule of manifest.endingRules) {
    if (rule.finalDay && !finalDay) continue;
    if (
      rule.meterAtMost &&
      !(Object.entries(rule.meterAtMost) as [MeterKey, number][]).every(([k, v]) => m[k] <= v)
    )
      continue;
    if (
      rule.meterAtLeast &&
      !(Object.entries(rule.meterAtLeast) as [MeterKey, number][]).every(([k, v]) => m[k] >= v)
    )
      continue;
    if (rule.missionIncomplete && visitReady(visit, manifest.missionTasks)) continue;
    return rule.ending;
  }
  return null;
}

export const campaign = () => activeChapter().campaign;
export const blocks = () => activeChapter().manifest.blocks;
export interface ColleagueState {
  trust: number;
  fatigue: number;
}
export type Relationships = Record<string, number>;
export const pairKey = (a: string, b: string) => [a, b].sort().join(":");
export function initialColleagues(): Record<string, ColleagueState> {
  return Object.fromEntries(
    campaign().characters.map((c) => [
      c.id,
      { trust: activeChapter().manifest.startTrust, fatigue: 0 },
    ]),
  );
}
export interface PendingDecision {
  id: string;
  source: string;
  text: string;
  effects: Effects;
  kind: "work" | "email" | "social" | "dialogue" | "event";
  worker?: string | undefined;
  partner?: string | undefined;
  pairTarget?: string | undefined;
  task?: VisitTask | undefined;
  /** The step of `task` this decision does; its cash comes from the mission reserve. */
  step?: string | undefined;
  route?: string | undefined;
  /** The part of `cashCost` that is the step's own cost, paid from the mission reserve. */
  stepCost?: number | undefined;
  trust?: number | undefined;
  pair?: number | undefined;
  dialogueTopic?: string | undefined;
  drinks?: boolean | undefined;
  contact?: string | undefined;
  contactTrust?: number | undefined;
  score?: number | undefined;
  energy?: number | undefined;
  composure?: number | undefined;
  flag?: string | undefined;
  timeCost?: number | undefined;
  cashCost?: number | undefined;
  guestTime?: number | undefined;
  /** The colleague who has work to do after a conversation; it takes one of their points. */
  helper?: string | undefined;
  overload?: boolean | undefined;
  /** A conversation reply that prepares a mission step. */
  groundwork?: { task: string; step: string } | undefined;
  service?: "express" | "driver" | undefined;
  location?: string | undefined;
  venue?: string | undefined;
  /** The authored reply included in this social outing, validated against the chapter pack. */
  socialScene?: { scene: string; choice: string } | undefined;
  /** The arranged meal that this was, by its number. It has happened and cannot be taken back. */
  outing?: number | undefined;
  remainingBlocks?: number | undefined;
  special?: "supplement" | undefined;
  formal?: boolean | undefined;
  traitChoice?: string | undefined;
  recall?: Outcome | undefined;
  emailId?: string | undefined;
  emailAction?: Action | undefined;
  eventId?: string | undefined;
  eventChoice?: string | undefined;
  playerSlot?: boolean | undefined;
  favour?: { character: string; delta: number } | undefined;
  teaches?: string | undefined;
  demarcheId?: string | undefined;
  demarcheRoute?: "self" | "colleague" | "eu" | "note" | "coordinate" | undefined;
  demarcheTrait?: string | undefined;
  gossipId?: string | undefined;
  gossipAction?: "pass" | "deny" | undefined;
  counts?: string[] | undefined;
  statDrift?: { stat: StatKey; delta: number } | undefined;
  languageGate?: { language: string; min: number } | undefined;
  interpreter?: string | undefined;
  languageLesson?: string | undefined;
  lessonLanguage?: string | undefined;
  examAnswers?: { question: string; answer: number }[] | undefined;
  /** The answer to a crisis: the stakes to save, one of them optionally by favour. */
  crisis?: { id: string; saved: string[]; favour?: string | undefined } | undefined;
  /** A colleague is on the way to this job of the team; its result is a scene (team.ts). */
  job?: string | undefined;
  /** The player has already done this: it only takes time. */
  done?: boolean | undefined;
}
export interface StoryChoice extends ChoiceGate {
  id: string;
  label: string;
  next?: string;
  effects?: Effects;
  result?: string;
  trust?: number;
  pair?: number;
  pairTarget?: string;
  score?: number;
  flag?: string;
  replace?: boolean;
  worker?: string;
  contact?: string;
  contactTrust?: number;
  staff?: string;
  cashCost?: number;
  formal?: boolean;
  favour?: { character: string; delta: number };
  teaches?: string;
  counts?: string[];
  statDrift?: { stat: StatKey; delta: number };
}
export type StoryOutcome = { status: "chosen" | "missed"; choice?: string };
export type StoryEvent = {
  id: string;
  title: string;
  npc: string;
  callInFor?: string;
  text: string;
  minDay: number;
  expiresDay?: number;
  location?: string;
  /**
   * How a pop-up without a location reaches the player: a phone call, a written message, or
   * someone at the embassy door. Visits need `remoteText` for when the player is elsewhere.
   */
  channel?: StoryChannel;
  remoteText?: string;
  /** Used instead of `text` when the caller is standing in the same room as the player. */
  inPersonText?: string;
  requires?: string;
  requiresFlag?: string;
  /** Days after the required choice flag resolves before this location lead becomes available. */
  daysAfterFlag?: number;
  requiresChoice?: { eventId: string; choiceId: string };
  relationshipGate?: { a: string; b: string; states?: RelationshipState[]; tag?: string };
  onMiss?: { text: string; effects: Effects; pair?: number; pairTarget?: string };
  choices: StoryChoice[];
};
export type StoryChannel = "call" | "message" | "visit";
/** A prerequisite must have succeeded; missed episodes cannot unlock continuations. */
export function storyPrerequisitesMet(
  event: StoryEvent,
  completed: string[],
  outcomes: Record<string, StoryOutcome>,
): boolean {
  return (
    (!event.requires ||
      (completed.includes(event.requires) && outcomes[event.requires]?.status !== "missed")) &&
    (!event.requiresChoice ||
      (outcomes[event.requiresChoice.eventId]?.status === "chosen" &&
        outcomes[event.requiresChoice.eventId]?.choice === event.requiresChoice.choiceId))
  );
}
/** The first day a story can be offered, or null while its required flag is absent. */
export function storyAvailableDay(
  event: Pick<StoryEvent, "minDay" | "requiresFlag" | "daysAfterFlag">,
  day: number,
  flags: string[],
  flagDays: Record<string, number> = {},
): number | null {
  if (!event.requiresFlag) return event.minDay;
  if (!flags.includes(event.requiresFlag)) return null;
  const resolvedDay = flagDays[event.requiresFlag];
  // Saves from before flag dates keep their already-earned leads available.
  const delayedDay = resolvedDay === undefined ? day : resolvedDay + (event.daysAfterFlag ?? 0);
  return Math.max(event.minDay, delayedDay);
}

/** Stories that reached their deadline after becoming available are recorded once. */
export function expiredStories(
  events: StoryEvent[],
  day: number,
  completed: string[],
  outcomes: Record<string, StoryOutcome>,
  flags: string[] = [],
  flagDays: Record<string, number> = {},
): StoryEvent[] {
  return events.filter((event) => {
    const availableDay = storyAvailableDay(event, day, flags, flagDays);
    return (
      availableDay !== null &&
      availableDay <= day &&
      event.expiresDay !== undefined &&
      Math.max(event.expiresDay, availableDay) < day &&
      !completed.includes(event.id) &&
      storyPrerequisitesMet(event, completed, outcomes)
    );
  });
}
/** Location leads remain available until resolved or expired. */
export function locationStories(
  day: number,
  completed: string[],
  outcomes: Record<string, StoryOutcome>,
  events: StoryEvent[] = campaign().events,
  flags: string[] = [],
  flagDays: Record<string, number> = {},
): StoryEvent[] {
  return events.filter((event) => {
    const availableDay = storyAvailableDay(event, day, flags, flagDays);
    return (
      !!event.location &&
      availableDay !== null &&
      availableDay <= day &&
      (event.expiresDay === undefined || day <= Math.max(event.expiresDay, availableDay)) &&
      !completed.includes(event.id) &&
      storyPrerequisitesMet(event, completed, outcomes)
    );
  });
}

export interface RememberedStory {
  event: StoryEvent;
  availableDay: number;
  ready: boolean;
}

/** Delayed choices the player has caused, including those not yet available to follow up. */
export function rememberedStories(
  day: number,
  completed: string[],
  outcomes: Record<string, StoryOutcome>,
  flags: string[],
  flagDays: Record<string, number> = {},
  events: StoryEvent[] = campaign().events,
): RememberedStory[] {
  return events.flatMap((event) => {
    if (
      event.daysAfterFlag === undefined ||
      !event.requiresFlag ||
      !flags.includes(event.requiresFlag) ||
      completed.includes(event.id) ||
      !storyPrerequisitesMet(event, completed, outcomes)
    )
      return [];
    const availableDay = storyAvailableDay(event, day, flags, flagDays);
    return availableDay === null ? [] : [{ event, availableDay, ready: availableDay <= day }];
  });
}
/** Select one to three available events; a day can be quiet when all stories are complete. */
export function dailyEvents(
  day: number,
  seed: number,
  completed: string[],
  outcomes: Record<string, StoryOutcome> = {},
  relationships: Relationships = Object.fromEntries(
    activeChapter().manifest.startRelationships.map((r) => [pairKey(r.a, r.b), r.value]),
  ),
): StoryEvent[] {
  const available = campaign().events.filter(
    (event) =>
      !event.location &&
      !event.callInFor &&
      relationshipGateMet(event, relationships) &&
      event.minDay <= day &&
      (event.expiresDay === undefined || day <= event.expiresDay) &&
      storyPrerequisitesMet(event, completed, outcomes) &&
      !completed.includes(event.id),
  );
  const hash = (id: string) =>
    [...id].reduce((n, char) => ((n * 31) ^ char.charCodeAt(0)) >>> 0, (seed + day * 7919) >>> 0);
  available.sort(
    (a, b) =>
      Number(Boolean(b.requires || b.requiresChoice)) -
        Number(Boolean(a.requires || a.requiresChoice)) || hash(a.id) - hash(b.id),
  );
  const relationshipScene = available.find((event) => event.relationshipGate);
  const ordinary = available
    .filter((event) => !event.relationshipGate)
    .slice(0, 1 + Math.abs((seed + day) % 3));
  return relationshipScene ? [relationshipScene, ...ordinary].slice(0, 3) : ordinary;
}
export function relationshipGateMet(event: StoryEvent, relationships: Relationships): boolean {
  const gate = event.relationshipGate;
  if (!gate) return true;
  const key = pairKey(gate.a, gate.b);
  const authored = activeChapter().manifest.startRelationships.find(
    (r) => pairKey(r.a, r.b) === key,
  );
  return (
    (!gate.states || gate.states.includes(relationshipState(relationships[key] ?? 50))) &&
    (!gate.tag || !!authored?.tags?.includes(gate.tag))
  );
}
export interface HospitalitySceneView {
  scene: HospitalityScene;
  context: string;
  text: string;
}

/**
 * The authored exchange available for this outing. The first reply resolves before `social:` is
 * set; the follow-up remains available until one of its replies sets its completion flag. Older
 * saves with an outing but no first-reply flag use the follow-up's default framing.
 */
export function hospitalityScene(
  guestId: string,
  venueId: string,
  storyFlags: string[],
): HospitalitySceneView | undefined {
  const scenes = activeChapter().hospitality.filter((scene) => scene.guest === guestId);
  const scene = !storyFlags.includes(`social:${guestId}`)
    ? scenes.find((item) => item.stage === "first")
    : scenes.find(
        (item) =>
          item.stage === "followup" &&
          item.completionFlag &&
          !storyFlags.includes(item.completionFlag),
      );
  if (!scene) return undefined;
  const variant = scene.variants?.find((item) => storyFlags.includes(item.requiresFlag));
  const venue = campaign().venues.find((item) => item.id === venueId)?.name ?? venueId;
  const format = (text: string) => text.replaceAll("{venue}", venue);
  return {
    scene,
    context: format(variant?.context ?? scene.context),
    text: format(variant?.text ?? scene.text),
  };
}

export function hospitalityCost(venueId: string, guestCount: number, block: number): number {
  const venue = campaign().venues.find((v) => v.id === venueId);
  if (!venue) return 0;
  const coffee = block === 0 || block === 2;
  const price = coffee ? (venueId === "embassy" ? 5 : 15) : venue.cost;
  return price * (guestCount + 1);
}
export function socialTrust(npc: string, venueId: string, workAtDinner: boolean): number {
  const c = campaign().characters.find((x) => x.id === npc);
  const venue = campaign().venues.find((x) => x.id === venueId);
  if (!c || !venue) return 0;
  return (
    (c.likes.includes(venue.setting) ? 6 : c.dislikes.includes(venue.setting) ? -5 : 2) -
    (workAtDinner ? 10 : 0)
  );
}
export function delegationSucceeds(
  worker: string,
  task: VisitTask,
  colleagues: Record<string, ColleagueState>,
  pairs: Relationships,
  partner?: string,
  block = 0,
  /** The skill needed; defaults to the task id (a step may name another). */
  skill: string = task,
): boolean {
  const c = campaign().characters.find((x) => x.id === worker);
  const state = colleagues[worker];
  if (
    !c ||
    !state ||
    block === 3 ||
    c.location !== activeChapter().manifest.officeLocation ||
    state.trust < 25 ||
    state.fatigue >= 80
  )
    return false;
  if (!partner) return c.skills.includes(skill);
  const teammate = campaign().characters.find(
    (person) =>
      person.id === partner && person.location === activeChapter().manifest.officeLocation,
  );
  const teammateState = colleagues[partner];
  if (
    partner === worker ||
    !teammate ||
    !teammateState ||
    teammateState.trust < 25 ||
    teammateState.fatigue >= 80 ||
    (pairs[pairKey(worker, partner)] ?? 50) < 25
  )
    return false;
  return c.skills.includes(skill) || teammate.skills.includes(skill);
}
