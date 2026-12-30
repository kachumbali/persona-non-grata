import { drawExam, languageRoll, learnLanguage, lessonReport, mistranslates } from "./languages";
import { pressReview, clippings } from "./press";
import {
  advancePersonnel,
  createPersonnel,
  effectiveTraits,
  type Drift,
  type PersonnelState,
} from "./personnel";
import {
  firstImpression,
  relationshipState,
  teamworkChange,
  trustModifier,
  traitsOf,
} from "./relationships";
import {
  demarcheAt,
  demarches as chapterDemarches,
  migrateDemarches,
  planDemarche,
  resolveDemarche,
  statusOf as demarcheStatus,
  tick as demarcheTick,
  type DemarcheProgress,
} from "./demarche";
import {
  accidentalReplyAll,
  charmGain,
  eligible,
  formalBonus,
  missedEffects,
  overnightRecovery,
  socialBonus,
  withInterpreter,
} from "./character";
import { create } from "zustand";
import { activeChapter, activeChapterId, DEFAULT_CHAPTER_ID } from "./chapters";
import { dueInvitations } from "./calendar";
import {
  activeCrisis,
  blockEvent,
  ceilings,
  choiceDp,
  choiceError,
  crisesOf,
  crisisById,
  crisisFlag,
  crisisOn,
  lossList,
  rescueCost,
  spareFavours,
  MAX_RESCUE_DP,
} from "./crisis";
import { AFTERMATH_PREFIX, describeOutcome, dueAftermaths, stepName } from "./aftermath";
import { addGroundwork, groundworkDp, hasGroundwork, spendGroundwork } from "./groundwork";
import {
  applySetbacks,
  emptyProgress,
  findStep,
  inPersonBlock,
  missionReserve,
  nextStep,
  parseStepRef,
  progressFromVisit,
  routeContext,
  routeFavourToSpend,
  routeStatus,
  setbacksBefore,
  stepCash,
  stepContext,
  stepDone,
  stepLabel,
  stepStatus,
  stepsOf,
  taskComplete,
  taskQuality,
  type MissionProgress,
} from "./mission";
import { absenceReason, isPresent } from "./presence";
import {
  answered,
  answerTo,
  CALLED_OFF,
  CALLED_OFF_LATE,
  cannotGo,
  contacts,
  isStaff,
  mealName,
  NO_SHOW,
  onJob,
  outingTime,
  tableScene,
  timesFor,
  unsuitable,
  venueOf,
  type Ask,
  type Outing,
} from "./invites";
import { createJSONStorage, persist } from "zustand/middleware";
import * as teams from "./team";
import type { Team } from "./team";
import { foundOut, FOUND_OUT, topicsOf, writeCable, type Cable, type Tone } from "./cables";
import { blockTexts, fill, pickSecretary, type PhoneText } from "./secretary";
import type { DispatchPack } from "./dispatch/types";
import type { PrologueEffect } from "./chapters/types";
import type { Moment } from "./dispatch/rules";
import {
  absTime,
  applyEffects,
  firstDayGrace,
  halveFirstPenalty,
  inFirstDayGrace,
  neverIgnored,
  blocks,
  campaign,
  clamp,
  computeStats,
  dailyEvents,
  delegationSucceeds,
  emails,
  expiredStories,
  hospitalityCost,
  hospitalityScene,
  initialColleagues,
  lastDay,
  pairKey,
  pickEnding,
  recordGoodwillChange,
  relationshipGateMet,
  socialTrust,
  startMeters,
  visitReady,
  type Effects,
  type Action,
  type ColleagueState,
  type Ending,
  type GoodwillChange,
  type Meters,
  type PendingDecision,
  type Relationships,
  type StoryEvent,
  type StoryOutcome,
  type VisitStatus,
} from "./rules";

import {
  capacityLedger,
  decisionCash,
  initialEconomy,
  lateFuel,
  money,
  playerCapacity,
  playerTime,
  reserveRelease,
  startRingFence,
  supplement,
  validatePlan,
  type Economy,
  firstName,
} from "./economy";

export interface Character {
  title: string;
  name: string;
  portrait: string;
  bio: string;
  traits: string[];
  startingTraits?: string[] | undefined;
  earnedQuirks?: string[] | undefined;
  curedTraits?: string[] | undefined;
  statDrift?: Drift | undefined;
  reputations?: string[] | undefined;
  languages?: Record<string, number> | undefined;
  languageProgress?: Record<string, number> | undefined;
  examAttempts?: number | undefined;
  firstHourDone?: boolean | undefined;
}
export interface LogEntry {
  day: number;
  time: number;
  text: string;
}
export interface GameState {
  /** Which chapter pack this save belongs to. */
  chapterId: string;
  character: Character | null;
  personnel: PersonnelState;
  personalFunds: number;
  tutorFees: number;
  tutorHomework: import("./rules").Email[];
  tutorIgnored: number;
  /** True once the first ignored mail of this posting has been halved (old saves: true). */
  firstIgnoreUsed: boolean;
  day: number;
  minute: number;
  block: number;
  meters: Meters;
  handled: Record<string, string>;
  log: LogEntry[];
  goodwillHistory: GoodwillChange[];
  visit: VisitStatus;
  /** Ids of the mission steps done, by task. `visit[task]` is true when all of a task's are. */
  missionSteps: MissionProgress;
  demarches: DemarcheProgress;
  unrequestedDemarches: number;
  favours: { owedToYou: Record<string, number>; youOwe: Record<string, number> };
  knownFacts: string[];
  stepQualities: Record<string, Record<string, "good" | "adequate">>;
  taskQualities: Record<string, "good" | "adequate">;
  usedRoutes: Record<string, string>;
  spentRoutes: Record<string, string[]>;
  routeDeliveries: Record<string, { route: string; dueDay: number }>;
  favourCalls: { character: string; dueDay: number }[];
  routeHistory: { task: string; step: string; route: string; kind: string }[];
  routeChanges: number;
  delayedRouteEffects: { dueDay: number; flag?: string; trust?: Record<string, number> }[];
  /** Ids of the setbacks that have already landed. */
  setbacksApplied: string[];
  ending: Ending | null;
  location: string;
  room: string;
  selectedNpc: string | null;
  colleagues: Record<string, ColleagueState>;
  relationships: Relationships;
  metPeople: string[];
  discoveredTraits: Record<string, string[]>;
  knownRelationships: string[];
  relationshipHistory: { day: number; pair: string; from: string; to: string }[];
  playerPairChanges: string[];
  pending: PendingDecision[];
  report: LogEntry[];
  score: number;
  energy: number;
  composure: number;
  alcohol: number;
  hangover: boolean;
  economy: Economy;
  turn: number;
  planError: string;
  yesterday: Record<number, PendingDecision[]>;
  todayPlans: Record<number, PendingDecision[]>;
  repeatYesterday: () => void;
  requestSupplement: () => void;
  raidReserve: () => void;
  seed: number;
  events: StoryEvent[];
  completedEvents: string[];
  storyFlags: string[];
  /** Posting day on which each choice flag first resolved; old saves may have no entry. */
  storyFlagDays: Record<string, number>;
  pressSeen: string[];
  pressDay: number;
  pressIds: string[];
  pressCompiler: "press" | "maxim";
  pressRead: boolean;
  pressDismissedDay: number;
  dismissPress: () => void;
  /** True once the posting briefing popup has been dismissed (old saves: true). */
  /** The first-day checklist: what the player has opened, and whether it was dismissed (old saves: dismissed). */
  firstHour: FirstHour;
  markFirstHour: (item: FirstHourOpened) => void;
  dismissChecklist: () => void;
  pressClippedDay: number;
  preparePress: () => void;
  readPress: () => void;
  clipPress: (id: string) => void;
  storyOutcomes: Record<string, StoryOutcome>;
  /** The flight to the posting is over (old saves: true). */
  arrived: boolean;
  /** Which secretary the player has, by id. */
  secretary: string;
  /** The team's jobs, the faxes and the people who remember; null in saves from before them. */
  team: Team | null;
  cables: Cable[];
  /** The secretary's texts, and how many of them were read. */
  texts: PhoneText[];
  textsRead: number;
  /** The part of the day, "day:block", in which the secretary last called. */
  called: string;
  /** Everybody the player has asked out, and what they answered. */
  outings: Outing[];
  invite: (ask: Ask) => boolean;
  /** Take the time and place that they suggested. */
  acceptOffer: (id: number) => boolean;
  cancelOuting: (id: number) => void;
  /** Go to the arranged meal, and say this there. */
  goOut: (id: number, choice: string, drinks: boolean) => boolean;
  /** The player has read what this person wrote. */
  readReplies: (guest: string) => void;
  arrive: (effects: PrologueEffect[]) => void;
  holdMeeting: () => void;
  sendTeam: (job: string, who: string | null) => boolean;
  /** `trip`: the job is somewhere the player has to drive to and back. */
  doTeamJob: (job: string, trip: boolean) => boolean;
  /** Sit down with somebody in the city, by their id in the campaign. */
  visitPerson: (character: string) => boolean;
  eveningTalk: (index: number) => boolean;
  openTeamFax: (index: number) => void;
  answerScene: (index: number) => void;
  closeScene: () => void;
  writeCable: (topic: string, tone: Tone) => boolean;
  /** The first so many texts have been read. */
  readTexts: (count: number) => void;
  callDone: () => void;
  start: (c: Character) => void;
  reset: () => void;
  move: (location: string, learnInTaxi?: boolean) => boolean;
  moveRoom: (room: string) => void;
  selectNpc: (id: string | null) => void;
  queue: (decision: PendingDecision, replacePlayer?: boolean) => boolean;
  removeDecision: (id: string) => void;
  answer: (id: string, action: Action, interpreter?: string) => void;
  recall: (id: string) => void;
  advance: () => void;
}
const seed = 23;
/** Devices opened for the first time, and first-day tips already read. */
export type FirstHourOpened = "fax" | "pc" | `tip:${string}`;
export interface FirstHour {
  opened: FirstHourOpened[];
  dismissed: boolean;
}
export type SavedGame = Omit<
  GameState,
  | "dismissPress"
  | "markFirstHour"
  | "dismissChecklist"
  | "preparePress"
  | "readPress"
  | "clipPress"
  | "start"
  | "reset"
  | "move"
  | "moveRoom"
  | "selectNpc"
  | "queue"
  | "removeDecision"
  | "answer"
  | "recall"
  | "advance"
  | "repeatYesterday"
  | "requestSupplement"
  | "raidReserve"
  | "arrive"
  | "holdMeeting"
  | "sendTeam"
  | "doTeamJob"
  | "visitPerson"
  | "eveningTalk"
  | "openTeamFax"
  | "answerScene"
  | "closeScene"
  | "writeCable"
  | "readTexts"
  | "callDone"
  | "invite"
  | "acceptOffer"
  | "cancelOuting"
  | "goOut"
  | "readReplies"
>;
const initialState = () => {
  const m = activeChapter().manifest;
  return {
    chapterId: activeChapterId(),
    hangover: false,
    economy: initialEconomy(),
    turn: 0,
    planError: "",
    yesterday: {},
    todayPlans: {},
    character: null,
    personnel: createPersonnel([], computeStats([])),
    personalFunds: m.debrief?.payslip.advance ?? 0,
    tutorFees: 0,
    tutorHomework: [],
    tutorIgnored: 0,
    firstIgnoreUsed: false,
    day: 1,
    minute: m.blocks[0].time,
    block: 0,
    meters: startMeters(),
    handled: {},
    log: [],
    goodwillHistory: [],
    visit: {},
    missionSteps: emptyProgress(),
    demarches: {} as DemarcheProgress,
    unrequestedDemarches: 0,
    favours: { owedToYou: {}, youOwe: {} },
    knownFacts: [] as string[],
    stepQualities: {} as Record<string, Record<string, "good" | "adequate">>,
    taskQualities: {} as Record<string, "good" | "adequate">,
    usedRoutes: {} as Record<string, string>,
    spentRoutes: {} as Record<string, string[]>,
    routeDeliveries: {} as Record<string, { route: string; dueDay: number }>,
    favourCalls: [] as { character: string; dueDay: number }[],
    routeHistory: [] as { task: string; step: string; route: string; kind: string }[],
    routeChanges: 0,
    delayedRouteEffects: [] as { dueDay: number; flag?: string; trust?: Record<string, number> }[],
    setbacksApplied: [] as string[],
    ending: null,
    location: m.startLocation,
    room: m.startRoom,
    selectedNpc: null,
    colleagues: initialColleagues(),
    relationships: Object.fromEntries(
      m.startRelationships.map((r) => [pairKey(r.a, r.b), r.value]),
    ) as Relationships,
    metPeople: [] as string[],
    discoveredTraits: {} as Record<string, string[]>,
    knownRelationships: [] as string[],
    relationshipHistory: [] as { day: number; pair: string; from: string; to: string }[],
    playerPairChanges: [] as string[],
    pending: [],
    report: [],
    score: 0,
    energy: m.startEnergy,
    composure: m.startComposure,
    alcohol: 0,
    seed,
    events: dailyEvents(1, seed, []),
    completedEvents: [],
    storyFlags: [],
    storyFlagDays: {} as Record<string, number>,
    pressSeen: [],
    pressDay: 0,
    pressIds: [],
    pressCompiler: "press" as const,
    pressRead: false,
    pressDismissedDay: 0,
    firstHour: { opened: [], dismissed: false } as FirstHour,
    pressClippedDay: 0,
    storyOutcomes: {},
    arrived: false,
    secretary: "",
    team: null as Team | null,
    cables: [] as Cable[],
    texts: [] as PhoneText[],
    textsRead: 0,
    called: "",
    outings: [] as Outing[],
  };
};

/** What a result of the team does to the two meters. */
const pull = ({ c, o }: Pick<Moment, "c" | "o">): Effects => ({
  ...(c ? { confidence: c * teams.PULL } : {}),
  ...(o ? { goodwill: o * teams.PULL } : {}),
});
/** The plan with the team's jobs as they are now; they take a colleague's time, not the player's. */
const withTeam = (plan: PendingDecision[], team: Team): PendingDecision[] => [
  ...plan.filter((p) => !p.job),
  ...teams.underWay(team).map(({ job, who }): PendingDecision => ({
    id: `job-${job}`,
    kind: "work",
    source: teams.jobs(teams.teamPack(), team).find((j) => j.id === job)!.title,
    text: "",
    effects: {},
    worker: who,
    timeCost: 0,
    job,
  })),
];
/** How much one step of liking is worth in trust. */
const LIKING = 4;
/** Diplo-Points spent on every trip across town. */
export const TRAVEL_DP = 1;

/**
 * A decision that works on a mission task must name a step that can be done now. A decision that
 * names only the task works on its next step. Returns the decision with the step and its cash
 * filled in, or the reason it cannot be queued.
 */
export function resolveStep(s: GameState, decision: PendingDecision): PendingDecision | string {
  if (!decision.task) return decision;
  const step = decision.step
    ? findStep(decision.task, decision.step)
    : nextStep(s.missionSteps, decision.task);
  if (!step) return decision.step ? `${decision.task}: no such mission step.` : decision;
  const label = stepLabel(step, decision.task, s.setbacksApplied);
  const status = stepStatus(stepContext(s), decision.task, step.id);
  if (status.state === "done") {
    // A mail can still be answered once its step is done by other means; it just confirms nothing.
    if (decision.kind !== "email") return `${label} is already done.`;
    const { task: _task, step: _step, ...rest } = decision;
    return rest;
  }
  if (status.state === "blocked") return `Not yet: ${label} (${status.reason}).`;
  if (step.routes) {
    if (decision.kind === "email" && !decision.route) {
      const { task: _task, step: _step, ...rest } = decision;
      return rest;
    }
    const key = `${decision.task}.${step.id}`;
    if (s.routeDeliveries[key]) return `${label}: confirmation is already on its way.`;
    const route = step.routes.find((r) => r.id === decision.route);
    if (!route) return `${label}: choose a route.`;
    const ctx = routeContext(s, decision.task, step.id);
    ctx.languages = withInterpreter(route, ctx.languages, decision.interpreter ?? "");
    const available = routeStatus(route, ctx);
    if (available.state !== "available")
      return `${label}: ${available.state === "blocked" ? available.reason : available.state}.`;
    if (decision.worker) return `${label}: choose a route in person.`;
    const cash = route.cash + (decision.cashCost ?? 0);
    return {
      ...decision,
      languageGate: route.requiresLanguage,
      counts: [...(decision.counts ?? []), ...(route.counts ?? [])],
      statDrift: route.statDrift ?? decision.statDrift,
      step: step.id,
      route: route.id,
      timeCost: groundworkDp(route.dp, s.storyFlags, decision.task, step.id),
      cashCost: cash,
      stepCost: route.fromGeneralFunds ? 0 : route.cash,
    };
  }
  const inPerson =
    decision.kind === "work" ? !decision.worker : decision.emailAction !== "delegate";
  const trustBlock = inPerson ? inPersonBlock(step, s.colleagues) : null;
  if (trustBlock) return `${label}: in person it ${trustBlock}. Send a colleague with the skill.`;
  const stepCost = stepCash(step, decision.task, s.setbacksApplied);
  const base = decision.cashCost ?? Math.max(0, -(decision.effects.budget ?? 0) * 100);
  const queued = { ...decision, step: step.id, stepCost, cashCost: base + stepCost };
  if (decision.kind !== "work" || decision.worker) return queued;
  if (!hasGroundwork(s.storyFlags, decision.task, step.id)) return queued;
  // Worked out from the step, so that a screen cannot take the reduction twice.
  const ordinary = step.dp ?? 2;
  const dp = decision.service === "express" ? Math.max(1, ordinary - 1) : ordinary;
  return { ...queued, timeCost: groundworkDp(dp, s.storyFlags, decision.task, step.id) };
}

/** Resolve an authored social reply from content rather than trusting effects supplied by the UI. */
function resolveSocialScene(s: GameState, requested: PendingDecision): PendingDecision | string {
  if (!requested.socialScene) return requested;
  if (requested.kind !== "social" || !requested.worker || !requested.venue)
    return "That reply does not belong to a social outing.";
  const view = hospitalityScene(requested.worker, requested.venue, s.storyFlags);
  const choice = view?.scene.choices.find((item) => item.id === requested.socialScene?.choice);
  if (view?.scene.id !== requested.socialScene.scene || !choice)
    return "That exchange has changed. Choose the reply again.";
  const name =
    campaign().characters.find((person) => person.id === requested.worker)?.name ??
    requested.worker;
  const venue =
    campaign().venues.find((item) => item.id === requested.venue)?.name ?? requested.venue;
  return {
    ...requested,
    text: `${requested.source} with ${name} at ${venue}: ${choice.result} Hospitality cost ${money(requested.cashCost ?? 0)}.`,
    flag: choice.flag,
    teaches: choice.teaches,
  };
}

/** The favour each planned route would spend. */
function routeFavours(s: GameState, plan: PendingDecision[]): (string | undefined)[] {
  return plan.map((p) => {
    if (!p.task || !p.step || !p.route) return undefined;
    const route = findStep(p.task, p.step)?.routes?.find((r) => r.id === p.route);
    return route && routeFavourToSpend(route, routeContext(s, p.task, p.step));
  });
}
/** The favour a planned crisis answer would spend. */
const crisisFavour = (plan: PendingDecision[]): string | undefined =>
  plan
    .flatMap((p) =>
      p.crisis?.favour
        ? (crisisById(p.crisis.id)?.stakes.find((x) => x.id === p.crisis?.favour)?.favourFrom ?? [])
        : [],
    )
    .at(0);

/** An answer to this block's crisis. The store, not the screen, decides the DP and the rest. */
function checkCrisis(s: GameState, requested: PendingDecision): QueueResult {
  const crisis = activeCrisis(s);
  if (!crisis || !requested.crisis || crisis.id !== requested.crisis.id)
    return { error: "That matter is no longer open." };
  const { saved, favour } = requested.crisis;
  const old = s.pending.filter((p) => !p.crisis);
  const problem = choiceError(
    crisis,
    { saved, favour },
    spareFavours(s.favours.owedToYou, routeFavours(s, old)),
  );
  if (problem) return { error: problem };
  const dp = choiceDp(crisis, { saved, favour }, s.storyFlags);
  const total = playerCapacity(s.character, s.energy, s.composure, s.alcohol, s.hangover).total;
  const left = total - old.reduce((n, p) => n + playerTime(p), 0);
  if (dp > left) return { error: `That needs ${dp} DP and you have ${Math.max(0, left)} left.` };
  const plan: PendingDecision[] = [
    ...old,
    {
      id: `crisis-${crisis.id}`,
      kind: "event",
      source: crisis.title,
      text: crisis.title,
      effects: {},
      timeCost: dp,
      cashCost: 0,
      crisis: { id: crisis.id, saved: [...saved], ...(favour ? { favour } : {}) },
    },
  ];
  const error = validatePlan(plan, s.block, s.economy, total);
  return error ? { error } : { plan };
}

/** The checks a queued decision must pass, as pure data: the plan it would make, or why not. */
type QueueResult =
  { plan: PendingDecision[]; error?: undefined } | { error: string; plan?: undefined };
export function checkQueue(
  s: GameState,
  requested: PendingDecision,
  replacePlayer = false,
): QueueResult {
  if (!s.character || s.ending) return { error: "" };
  if (requested.crisis) return checkCrisis(s, requested);
  if (
    requested.eventId &&
    crisisOn(s.day, s.block) &&
    s.events[s.block]?.id === requested.eventId &&
    !campaign().events.some((e) => e.id === requested.eventId && (e as StoryEvent).location)
  )
    return { error: "Something more urgent has taken its place." };
  if (
    requested.interpreter &&
    (!requested.languageGate ||
      !["sola", "anselm", "maxim"].includes(requested.interpreter) ||
      (s.character.languages?.[requested.languageGate.language] ?? 0) !== 0)
  ) {
    return { error: "That interpreter is not available for this choice." };
  }
  if (requested.examAnswers) {
    const host = activeChapter().manifest.hostLanguage;
    const exam = host?.exam;
    const attempt = s.character.examAttempts ?? 0;
    const questions = exam ? drawExam(exam.questions, s.seed, attempt) : [];
    if (
      !host ||
      !exam ||
      s.day !== exam.day ||
      s.block !== exam.block ||
      (s.character.languages?.[host.id] ?? 0) < 2 ||
      requested.timeCost !== 2 ||
      requested.examAnswers.length !== 5 ||
      s.pending.some((item) => !!item.examAnswers) ||
      questions.some(
        (question) =>
          !requested.examAnswers?.some(
            (answer) =>
              answer.question === question.id &&
              Number.isInteger(answer.answer) &&
              answer.answer >= 0 &&
              answer.answer < question.answers.length,
          ),
      ) ||
      s.storyFlags.some((flag) => flag.startsWith("language-exam:"))
    ) {
      return { error: "The language examination is unavailable." };
    }
  }
  if (requested.languageLesson) {
    const teacher = activeChapter().manifest.hostLanguage?.teachers?.find(
      (item) => item.id === requested.languageLesson,
    );
    if (
      !teacher ||
      (requested.lessonLanguage !== undefined &&
        requested.lessonLanguage !== "communique" &&
        requested.lessonLanguage !== activeChapter().manifest.hostLanguage?.id) ||
      (requested.lessonLanguage === "communique" && teacher.id === "fixer") ||
      (teacher.id === "tutor" && s.tutorIgnored >= 3) ||
      (teacher.id === "fixer" && (!requested.id.startsWith("travel-") || !requested.location)) ||
      (teacher.id !== "fixer" && teacher.character && requested.worker !== teacher.character) ||
      requested.timeCost !== 1 ||
      s.personalFunds <
        teacher.fee +
          s.pending.reduce(
            (sum, item) =>
              sum +
              (activeChapter().manifest.hostLanguage?.teachers?.find(
                (entry) => entry.id === item.languageLesson,
              )?.fee ?? 0),
            0,
          )
    ) {
      return { error: "That language lesson is not available." };
    }
  }
  if (requested.kind === "social") {
    if (s.pending.some((p) => p.outing !== undefined))
      return { error: "You have had your break in this part of the day." };
    if (requested.worker && requested.venue) {
      const problem = unsuitable(requested.venue, requested.worker, s.block);
      if (problem) return { error: problem };
    }
  }
  // Nobody can be talked to, or followed up, after they have gone.
  const talkingTo =
    requested.kind === "dialogue" && /^(conversation|gossip|reputation)-/.test(requested.id)
      ? requested.worker
      : (campaign().events as StoryEvent[]).find(
          (event) => event.id === requested.eventId && event.location,
        )?.npc;
  if (talkingTo && !isPresent(talkingTo, s.block)) {
    return { error: absenceReason(talkingTo, s.block) };
  }
  if (requested.eventId && requested.eventChoice) {
    const choice = campaign()
      .events.find((event) => event.id === requested.eventId)
      ?.choices.find((item) => item.id === requested.eventChoice);
    if (
      choice &&
      !eligible(
        choice,
        s.character.traits,
        computeStats(s.character.traits, s.character.statDrift),
        s.personnel.reputations,
        choice.requiresLanguage &&
          requested.interpreter &&
          choice.requiresLanguage.language !== "communique"
          ? {
              ...s.character.languages,
              [choice.requiresLanguage.language]: Math.max(
                1,
                s.character.languages?.[choice.requiresLanguage.language] ?? 0,
              ),
            }
          : s.character.languages,
      )
    ) {
      return { error: "That choice is not available to your personnel file." };
    }
  }
  if (
    requested.gossipId &&
    (!s.knownFacts.includes(`gossip:${requested.gossipId}`) ||
      !campaign().gossip?.some((g) => g.id === requested.gossipId) ||
      !requested.worker ||
      !campaign().characters.some((c) => c.id === requested.worker && c.location === s.location))
  ) {
    return { error: "That gossip or listener is not available here." };
  }
  const social = resolveSocialScene(s, requested);
  if (typeof social === "string") return { error: social };
  const stepped = resolveStep(s, social);
  if (typeof stepped === "string") {
    return { error: stepped };
  }
  let decision = stepped;
  if (replacePlayer && s.pending.some((p) => p.remainingBlocks === 1)) {
    return { error: "A commitment is already in progress; finish it before replacing the plan." };
  }
  const old = s.pending.filter(
    (p) =>
      !(decision.kind === "social" && p.kind === "social") &&
      !(
        replacePlayer &&
        playerTime(p) > 0 &&
        !p.id.startsWith("travel-") &&
        !p.crisis &&
        !p.done &&
        p.outing === undefined
      ),
  );
  const prepared = planDemarche({ ...s, pending: old }, decision);
  if (typeof prepared === "string") {
    return { error: prepared };
  }
  decision = prepared;
  if (
    decision.route &&
    old.some((p) => p.task === decision.task && p.step === decision.step && p.route)
  ) {
    return { error: "A route for this step is already in the plan." };
  }
  if (decision.route && decision.task && decision.step) {
    const route = findStep(decision.task, decision.step)?.routes?.find(
      (r) => r.id === decision.route,
    );
    const who = route && routeFavourToSpend(route, routeContext(s, decision.task, decision.step));
    const reserved = who
      ? old.filter(
          (p) =>
            p.task &&
            p.step &&
            p.route &&
            (() => {
              const other = findStep(p.task!, p.step!)?.routes?.find((r) => r.id === p.route);
              return other && routeFavourToSpend(other, routeContext(s, p.task!, p.step!)) === who;
            })(),
        ).length
      : 0;
    if (who && reserved + (crisisFavour(old) === who ? 1 : 0) >= (s.favours.owedToYou[who] ?? 0)) {
      return { error: "That favour is already promised to another route." };
    }
    const newFlag = route?.consequences?.flag;
    const conflicts = old.some((p) => {
      const other =
        p.task && p.step && p.route
          ? findStep(p.task, p.step)?.routes?.find((r) => r.id === p.route)
          : undefined;
      return (
        (route?.requires?.expiresOnFlag &&
          [p.flag, other?.consequences?.flag].includes(route.requires.expiresOnFlag)) ||
        route?.requires?.expiresOnFlags?.some((flag) =>
          [p.flag, other?.consequences?.flag].includes(flag),
        ) ||
        (newFlag &&
          (other?.requires?.expiresOnFlag === newFlag ||
            other?.requires?.expiresOnFlags?.includes(newFlag)))
      );
    });
    if (conflicts) {
      return { error: "Those routes make conflicting commitments. Choose one." };
    }
  }
  const plan = [...old, decision];
  const error =
    decision.special === "supplement" && s.economy.supplementUsed
      ? "Capital has already granted your supplement."
      : validatePlan(
          plan,
          s.block,
          s.economy,
          playerCapacity(s.character, s.energy, s.composure, s.alcohol, s.hangover).total,
        );
  if (error) {
    return { error: error };
  }
  return { plan };
}

/** “Get the landing permit: A permit.” */
const resultLine = (now: Moment): string => (now.got ? `${now.title}: ${now.got}.` : now.title);

/** What a click would do with this decision: go through, need a yes first, or be refused. */
export function foresee(s: GameState, decision: PendingDecision): { ask: boolean; error?: string } {
  const error = checkQueue(s, decision).error;
  if (error === undefined) return { ask: false };
  // A colleague with routine work can still be asked, at a price.
  const ask =
    / has routine duties this block\./.test(error) &&
    checkQueue(s, { ...decision, overload: true }).error === undefined;
  return ask ? { ask } : { ask, error };
}

type Set = (change: Partial<GameState> | ((s: GameState) => Partial<GameState>)) => void;

/** The arranged meal as a decision, with what the player says there, or why it cannot be. */
function mealDecision(
  s: GameState,
  o: Outing,
  choiceId: string,
  drinks: boolean,
): PendingDecision | string {
  if (o.state !== "agreed" || o.day !== s.day || o.block !== s.block) return "That is not now.";
  const away = cannotGo(s, o);
  if (away) return away;
  const scene = tableScene(s, o.guest, o.venue, o.block);
  const choice = scene?.choices.find((c) => c.id === choiceId);
  if (!scene || !choice) return "That is not possible.";
  const venue = venueOf(o.venue)!;
  const overtime = !!choice.work && o.block === 3 && isStaff(o.guest);
  const source = `${blocks()[o.block]?.social} with ${firstName(o.guest)}`;
  return {
    id: "social",
    kind: "social",
    source,
    text: `${source} at ${venue.name}: ${choice.result}`,
    effects: choice.effects ?? {},
    cashCost: hospitalityCost(o.venue, 1, o.block),
    timeCost: outingTime(s, o.venue),
    // A break is not work: it takes nothing from the points of a colleague.
    guestTime: 0,
    venue: o.venue,
    worker: o.guest,
    outing: o.id,
    ...(scene.scene ? { socialScene: { scene: scene.scene, choice: choice.id } } : {}),
    flag: scene.flag?.(choice.id),
    drinks: drinks && venue.guests !== "staff",
    trust: socialTrust(o.guest, o.venue, overtime) + (choice.trust ?? 0),
    energy: o.block === 1 || o.block === 3 ? 12 : 5,
    composure: 2 + (choice.composure ?? 0),
  };
}
/** Why the player cannot go to this meal now; null if they can. */
export function mealProblem(s: GameState, o: Outing): string | null {
  const first = tableScene(s, o.guest, o.venue, o.block)?.choices[0]?.id ?? "";
  const meal = mealDecision(s, o, first, false);
  return typeof meal === "string" ? meal : (checkQueue(s, meal).error ?? null);
}

/** Inviting people by call or text, and going to eat with them. */
function outingActions(set: Set, get: () => GameState) {
  const change = (id: number, to: Partial<Outing>) =>
    set((s) => ({ outings: s.outings.map((o) => (o.id === id ? { ...o, ...to } : o)) }));
  const refuse = (planError: string) => {
    set({ planError });
    return false;
  };
  return {
    invite: (ask: Ask) => {
      const s = get();
      if (!s.character || s.ending) return false;
      if (!contacts(s).some((c) => c.id === ask.guest))
        return refuse("You do not have a number for them yet.");
      const time = timesFor(s, ask.guest, ask.by).find(
        (t) => t.day === ask.day && t.block === ask.block,
      );
      const problem = time
        ? (time.problem ?? unsuitable(ask.venue, ask.guest, ask.block))
        : "That is too late, or too far away.";
      if (problem) return refuse(problem);
      const { guest, venue, day, block, by } = ask;
      const asked: Outing = {
        id: s.outings.reduce((n, o) => Math.max(n, o.id), 0) + 1,
        ...{ guest, venue, day, block, by },
        state: "asked",
        reply: "",
      };
      set({
        outings: [...s.outings, by === "call" ? answered(asked, answerTo(s, ask)) : asked],
        planError: "",
      });
      return true;
    },
    acceptOffer: (id: number) => {
      const s = get();
      const offer = s.outings.find((o) => o.id === id && o.state === "offer");
      if (!offer || s.ending) return false;
      const taken = timesFor(
        { ...s, outings: s.outings.filter((o) => o !== offer) },
        offer.guest,
        "call",
      ).find((t) => t.day === offer.day && t.block === offer.block);
      if (!taken || taken.problem) return refuse(taken?.problem ?? "It is too late for that now.");
      change(id, { state: "agreed" });
      set({ planError: "" });
      return true;
    },
    cancelOuting: (id: number) => {
      const s = get();
      const o = s.outings.find((x) => x.id === id);
      if (!o || !["agreed", "offer", "asked"].includes(o.state)) return;
      change(id, { state: "off", news: false });
      const person = s.colleagues[o.guest];
      if (o.state !== "agreed" || !person) return;
      const loss = o.day === s.day && o.block === s.block ? CALLED_OFF_LATE : CALLED_OFF;
      const text = `You called off ${mealName(o.block)} with ${firstName(o.guest)}. Trust −${loss}.`;
      set({
        colleagues: {
          ...s.colleagues,
          [o.guest]: { ...person, trust: clamp(person.trust - loss) },
        },
        log: [...s.log, { day: s.day, time: s.minute, text }],
      });
    },
    goOut: (id: number, choiceId: string, drinks: boolean) => {
      const s = get();
      const o = s.outings.find((x) => x.id === id);
      if (!o) return false;
      const meal = mealDecision(s, o, choiceId, drinks);
      if (typeof meal === "string") return refuse(meal);
      const ok = get().queue(meal);
      if (ok) change(id, { state: "done" });
      return ok;
    },
    readReplies: (guest: string) => {
      if (get().outings.some((o) => o.guest === guest && o.news))
        set((s) => ({
          outings: s.outings.map((o) => (o.guest === guest && o.news ? { ...o, news: false } : o)),
        }));
    },
  };
}

/** Everything the player does with the team, in person, on paper and on the phone. */
function teamActions(set: Set, get: () => GameState) {
  /** A plan with something the player does right now in it, or why there is no time for it. */
  const spend = (s: GameState, id: string, source: string, dp: number): QueueResult => {
    const plan: PendingDecision[] = [
      ...s.pending,
      {
        id: `own-${s.pending.length}-${id}`,
        kind: "work",
        source,
        text: "",
        effects: {},
        timeCost: dp,
        done: true,
      },
    ];
    const total = playerCapacity(s.character, s.energy, s.composure, s.alcohol, s.hangover).total;
    const left = total - s.pending.reduce((n, p) => n + playerTime(p), 0);
    if (dp > left) return { error: `That needs ${dp} DP, and you have ${Math.max(0, left)} left.` };
    const error = validatePlan(plan, s.block, s.economy, total);
    return error ? { error } : { plan };
  };
  /** Takes over a new state of the team. A result that has just been told counts now. */
  const take = (team: Team, pending = get().pending) => {
    const s = get();
    const { now } = team.play;
    const change: Partial<GameState> = { team, pending, planError: "" };
    if (now && now !== s.team?.play.now && !now.waiting && (now.got || now.c || now.o)) {
      const meters = applyEffects(s.meters, pull(now), ceilings(s.storyFlags));
      const entry = { day: s.day, time: s.minute, text: resultLine(now) };
      change.meters = meters;
      change.goodwillHistory = [
        ...s.goodwillHistory,
        recordGoodwillChange(s.meters, meters, { ...entry, source: now.title, kind: "Outcome" }),
      ];
      change.log = [...s.log, entry];
      change.report = [...s.report, entry];
      const who = now.memory && teams.characterOf(now.memory.who);
      const person = who ? s.colleagues[who] : undefined;
      if (who && person)
        change.colleagues = {
          ...s.colleagues,
          [who]: { ...person, trust: clamp(person.trust + LIKING * now.memory!.likes) },
        };
    }
    // The end waits until the last scene has been told.
    if (!now) change.ending = s.ending ?? pickEnding(change.meters ?? s.meters, false, s.visit);
    set(change);
  };
  const active = () => {
    const s = get();
    return s.character && !s.ending && s.team ? { s, team: s.team, pack: teams.teamPack() } : null;
  };
  /** Pay for something the player does in person, then do it. */
  const act = (
    id: string,
    source: string,
    dp: number,
    change: (pack: DispatchPack, team: Team) => Team,
  ): boolean => {
    const at = active();
    if (!at || at.team.play.now) return false;
    const team = change(at.pack, at.team);
    if (team === at.team) return false;
    const { plan, error } = spend(at.s, id, source, dp);
    if (!plan) {
      set({ planError: error });
      return false;
    }
    take(team, plan);
    return true;
  };
  return {
    arrive: (effects: PrologueEffect[]) => {
      const s = get();
      if (!s.character || s.arrived) return;
      const sum = (key: "funds" | "confidence" | "goodwill" | "energy") =>
        effects.reduce((n, e) => n + (e[key] ?? 0), 0);
      const colleagues = { ...s.colleagues };
      for (const [id, change] of effects.flatMap((e) => Object.entries(e.trust ?? {}))) {
        const person = colleagues[id];
        if (person) colleagues[id] = { ...person, trust: clamp(person.trust + change) };
      }
      const { dispatch, secretary } = activeChapter();
      const pack = dispatch ? teams.teamPack() : null;
      const team = pack && teams.newTeam(pack, s.character.portrait);
      const texts =
        pack && team && secretary
          ? blockTexts(secretary, pack, team, s.block, { lapsed: [], found: [], cableToday: false })
          : [];
      set({
        arrived: true,
        team,
        colleagues,
        energy: clamp(s.energy + sum("energy")),
        economy: { ...s.economy, funds: s.economy.funds + sum("funds") },
        meters: applyEffects(s.meters, {
          confidence: sum("confidence"),
          goodwill: sum("goodwill"),
        }),
        texts: texts.map((text) => ({ day: s.day, block: s.block, text })),
      });
    },
    holdMeeting: () => set((s) => (s.team ? { team: teams.holdMeeting(s.team) } : {})),
    sendTeam: (job: string, who: string | null): boolean => {
      const at = active();
      if (!at) return false;
      const { s, pack } = at;
      const team = teams.assign(pack, at.team, job, who, s.block);
      if (team === at.team) return false;
      const plan = withTeam(s.pending, team);
      const total = playerCapacity(s.character, s.energy, s.composure, s.alcohol, s.hangover).total;
      if (validatePlan(plan, s.block, s.economy, total)) {
        set({
          planError: `${who ? firstName(who) : "Somebody"} already has other work in this part of the day.`,
        });
        return false;
      }
      take(team, plan);
      return true;
    },
    doTeamJob: (job: string, trip: boolean): boolean => {
      const at = active();
      if (!at || !teams.canDo(at.pack, at.team, job, at.s.block)) return false;
      const title = teams.jobs(at.pack, at.team).find((j) => j.id === job)!.title;
      // Whoever was on the way there stays at the embassy instead.
      const pending = at.s.pending.filter((p) => p.job !== job);
      if (pending.length !== at.s.pending.length) set({ pending });
      const dp = teams.JOB_DP + (trip ? TRAVEL_DP : 0);
      const ok = act(job, `You · ${title}`, dp, (pack, team) => teams.doJob(pack, team, job));
      if (!ok) set({ pending: at.s.pending });
      return ok;
    },
    visitPerson: (character: string): boolean => {
      const who = activeChapter().dispatch?.contacts.find(
        (c) => teams.characterOf(c.who) === character,
      );
      if (!who) return false;
      const name = campaign().characters.find((c) => c.id === character)?.name ?? character;
      return act(who.who, `You · A talk with ${name}`, 0, (pack, team) =>
        teams.startVisit(pack, team, who.who),
      );
    },
    eveningTalk: (index: number): boolean => {
      const at = active();
      const who = at && teams.talks(at.pack, at.team, at.s.block)[index]?.who;
      const ok = act("evening", "You · An evening talk", 0, (pack, team) =>
        teams.startTalk(pack, team, index),
      );
      // The same matter is not raised again as a conversation in the office.
      if (ok && at && who)
        set({ storyFlags: [...get().storyFlags, `evening:${at.s.day}:${teams.characterOf(who)}`] });
      return ok;
    },
    openTeamFax: (index: number) => {
      const at = active();
      if (at) set({ team: teams.openFax(at.pack, at.team, index), planError: "" });
    },
    answerScene: (index: number) => {
      const at = active();
      if (!at) return;
      const fax = at.team.play.phase === "fax";
      const team = teams.answerNow(at.pack, at.team, index);
      if (team === at.team) return;
      let pending = at.s.pending;
      if (fax && !team.play.now?.waiting) {
        const title = team.play.now?.title ?? "Fax";
        const { plan, error } = spend(at.s, "fax", `You · Fax: ${title}`, teams.FAX_DP);
        if (!plan) {
          set({ planError: error });
          return;
        }
        pending = plan;
      }
      take(team, pending);
      const more = team.play.jobs.filter((id) => !at.team.play.jobs.includes(id));
      const { secretary } = activeChapter();
      if (secretary && more.length)
        set((s) => ({
          texts: [
            ...s.texts,
            ...more.map((id) => ({
              day: s.day,
              block: s.block,
              text: fill(secretary.texts.newJob, {
                job: teams.jobs(at.pack, team).find((j) => j.id === id)!.title,
              }),
            })),
          ],
        }));
    },
    closeScene: () => {
      const at = active();
      if (at) take(teams.closeNow(at.pack, at.team));
    },
    writeCable: (id: string, tone: Tone): boolean => {
      const at = active();
      const data = activeChapter().cables;
      if (!at || !data || !canWriteCable(at.s)) return false;
      const { s } = at;
      const topic = cableTopics(s).find((item) => item.id === id);
      if (!topic) return false;
      const cable = writeCable(data, topic, tone, s.day, s.seed);
      const { plan, error } = spend(s, "cable", `You · Cable: ${topic.title}`, teams.CABLE_DP);
      if (!plan) {
        set({ planError: error });
        return false;
      }
      const meters = applyEffects(s.meters, { confidence: cable.hq }, ceilings(s.storyFlags));
      const entry = { day: s.day, time: s.minute, text: `Cable to Capital: ${cable.text}` };
      set({
        cables: [...s.cables, cable],
        pending: plan,
        planError: "",
        meters,
        goodwillHistory: [
          ...s.goodwillHistory,
          recordGoodwillChange(s.meters, meters, {
            ...entry,
            source: "Cable to Capital",
            kind: "Outcome",
          }),
        ],
        log: [...s.log, entry],
      });
      return true;
    },
    readTexts: (count: number) => set((s) => ({ textsRead: Math.max(s.textsRead, count) })),
    callDone: () => set((s) => ({ called: `${s.day}:${s.block}` })),
  };
}

/** What the player can report today. */
export const cableTopics = (s: Pick<GameState, "team" | "day">) => {
  const data = activeChapter().cables;
  const pack = activeChapter().dispatch;
  return data && pack && s.team
    ? topicsOf(
        data,
        s.team.play.log,
        s.day,
        (title) => pack.jobs.find((job) => job.title === title)?.id,
      )
    : [];
};
/** One cable a day, once there is something to report. */
export const canWriteCable = (s: Pick<GameState, "cables" | "day" | "block">): boolean =>
  s.block >= 2 && !s.cables.some((cable) => cable.day === s.day);

export const useGame = create<GameState>()(
  persist<GameState, [], [], SavedGame>(
    (set, get) => ({
      ...initialState(),
      dismissPress: () => set((s) => ({ pressDismissedDay: s.day })),
      markFirstHour: (item) =>
        set((s) =>
          s.firstHour.opened.includes(item)
            ? s
            : { firstHour: { ...s.firstHour, opened: [...s.firstHour.opened, item] } },
        ),
      dismissChecklist: () =>
        set((s) => ({
          firstHour: { ...s.firstHour, dismissed: true },
          character: s.character ? { ...s.character, firstHourDone: true } : s.character,
        })),
      preparePress: () => {
        const s = get();
        if (s.block !== 0 || s.pressDay === s.day) return;
        const hostId = activeChapter().manifest.hostLanguage?.id;
        const review = pressReview(
          s,
          s.day,
          (s.character?.languages?.[hostId ?? ""] ?? 0) >= 2 ? "standard" : "maxim",
        );
        set({
          pressDay: s.day,
          pressIds: review.clippings.map((c) => c.id),
          pressCompiler: review.compiler,
          pressRead: false,
        });
      },
      readPress: () => {
        const s = get();
        if (s.block !== 0 || s.pressDay !== s.day) return;
        const flags = [...s.storyFlags];
        for (const id of s.pressIds) {
          const flag = clippings().find((c) => c.id === id)?.flagOnRead;
          if (flag && !flags.includes(flag)) flags.push(flag);
        }
        if (
          s.day >= 4 &&
          s.pressIds.some((id) => clippings().find((c) => c.id === id)?.signal) &&
          !flags.includes("fuel-lead")
        )
          flags.push("fuel-lead");
        set({
          pressRead: true,
          knownFacts: [
            ...new Set([
              ...s.knownFacts,
              ...(campaign().gossip ?? [])
                .filter((g) => g.source === "press" && g.day <= s.day)
                .map((g) => `gossip:${g.id}`),
              ...s.pressIds.flatMap((id) => {
                const fact = clippings().find((c) => c.id === id)?.teaches;
                return fact ? [fact] : [];
              }),
            ]),
          ],
          pressSeen: [...new Set([...s.pressSeen, ...s.pressIds])],
          storyFlags: flags,
        });
      },
      clipPress: (id) => {
        const s = get();
        if (
          s.block !== 0 ||
          s.pressDay !== s.day ||
          s.pressClippedDay === s.day ||
          !s.pressIds.includes(id)
        )
          return;
        const clipping = clippings().find((c) => c.id === id);
        if (!clipping) return;
        const useful = clipping.signal || clipping.capital;
        const text = useful
          ? `Capital receives: ${clipping.headline}.`
          : "Capital asks you to stop forwarding the horoscope.";
        const meters = applyEffects(
          s.meters,
          { confidence: useful ? 2 : -1 },
          ceilings(s.storyFlags),
        );
        const entry = { day: s.day, time: s.minute, text };
        set({
          meters,
          pressClippedDay: s.day,
          goodwillHistory: [
            ...s.goodwillHistory,
            recordGoodwillChange(s.meters, meters, {
              ...entry,
              source: "Press review",
              kind: "Outcome",
            }),
          ],
          log: [...s.log, entry],
          report: [...s.report, entry],
        });
      },
      start: (character) =>
        set({
          ...initialState(),
          character,
          secretary: activeChapter().secretary
            ? pickSecretary(activeChapter().secretary!, Math.random())
            : "",
          firstHour: { opened: [], dismissed: !!character.firstHourDone },
          personnel: createPersonnel(
            character.traits,
            computeStats(character.traits, character.statDrift),
            character.earnedQuirks,
            character.curedTraits,
            character.statDrift,
            character.reputations,
          ),
          log: [
            {
              day: 1,
              time: activeChapter().manifest.blocks[0].time,
              text: activeChapter().manifest.openingLog,
            },
          ],
        }),
      reset: () => set({ ...initialState() }),
      ...teamActions(set, get),
      ...outingActions(set, get),
      move: (location, learnInTaxi = false) => {
        const s = get();
        const place = campaign().locations.find((l) => l.id === location);
        if (s.ending || !place || location === s.location) return false;
        const appointment = s.pending.find(
          (p) => p.location && !p.id.startsWith("travel-") && playerTime(p) > 0,
        );
        if (appointment) {
          const placeName =
            campaign().locations.find((l) => l.id === appointment.location)?.name ??
            appointment.location;
          set({
            planError: `You have an appointment: ${appointment.source} at ${placeName}. Cancel it before travelling.`,
          });
          return false;
        }
        const ok = get().queue({
          id: `travel-${s.pending.length}-${location}`,
          kind: "work",
          timeCost: TRAVEL_DP,
          source: `Travel to ${place.name}`,
          text: `You travelled to ${place.name}.`,
          effects: {},
          energy: -3,
          location,
          languageLesson: learnInTaxi ? "fixer" : undefined,
        });
        if (ok) {
          const people = teams.peopleHere({ ...s, location }).map((c) => c.id);
          const overheard = (campaign().gossip ?? []).filter(
            (g) =>
              g.source === "overheard" &&
              (!g.requiresLanguage ||
                (s.character?.languages?.[g.requiresLanguage.language] ?? 0) >= 1) &&
              (!g.requiresLanguage ||
                (s.character?.languages?.[g.requiresLanguage.language] ?? 0) < 4 ||
                languageRoll(s.seed, `${s.day}:${location}:${g.id}`) % 2 === 0) &&
              g.day <= s.day &&
              people.includes(g.subject) &&
              g.knowers.some((id) => people.includes(id)) &&
              s.relationships[
                pairKey(
                  g.subject,
                  g.knowers.find((id) => people.includes(id))!,
                )
              ] !== undefined,
          );
          set({
            location,
            selectedNpc: null,
            knownFacts: [
              ...new Set([
                ...get().knownFacts,
                ...overheard.flatMap((g) => [
                  `gossip:${g.id}`,
                  ...(g.requiresLanguage &&
                  (s.character?.languages?.[g.requiresLanguage.language] ?? 0) <
                    g.requiresLanguage.min
                    ? [`gossip-garbled:${g.id}`]
                    : []),
                ]),
              ]),
            ],
          });
        }
        return ok;
      },
      moveRoom: (room) => set({ room }),
      selectNpc: (selectedNpc) =>
        set((s) => {
          const person = campaign().characters.find((c) => c.id === selectedNpc);
          if (!person || !s.character) return { selectedNpc };
          if (!isPresent(person.id, s.block)) return { selectedNpc: null };
          const out = s.team ? teams.outside(teams.teamPack(), s.team) : [];
          if (out.some((who) => teams.characterOf(who) === person.id)) return { selectedNpc: null };
          const rumours = traitsOf(person).some((t) => t.gossips)
            ? (campaign().gossip ?? [])
                .filter((g) => g.day <= s.day && g.knowers.includes(person.id))
                .map((g) => `gossip:${g.id}`)
            : [];
          const knownFacts = [...new Set([...s.knownFacts, ...rumours])];
          if (s.metPeople.includes(person.id)) return { selectedNpc, knownFacts };
          const colleague = s.colleagues[person.id];
          const trust = clamp(
            (colleague?.trust ?? 50) +
              firstImpression(
                person,
                s.character.traits,
                computeStats(s.character.traits, s.character.statDrift),
              ),
          );
          const before = relationshipState(colleague?.trust ?? 50);
          const after = relationshipState(trust);
          const transition = { day: s.day, pair: `player:${person.id}`, from: before, to: after };
          const notice = {
            day: s.day,
            time: s.minute,
            text: `Your relationship with ${person.name}: ${before} has become ${after}.`,
          };
          return {
            selectedNpc,
            knownFacts,
            metPeople: [...s.metPeople, person.id],
            discoveredTraits: { ...s.discoveredTraits, [person.id]: person.traits.slice(0, 1) },
            colleagues: {
              ...s.colleagues,
              [person.id]: { fatigue: colleague?.fatigue ?? 0, trust },
            },
            ...(before !== after
              ? {
                  relationshipHistory: [...s.relationshipHistory, transition],
                  log: [...s.log, notice],
                  report: [...s.report, notice],
                }
              : {}),
          };
        }),
      queue: (requested, replacePlayer = false) => {
        const result = checkQueue(get(), requested, replacePlayer);
        if (result.plan) {
          set({ pending: result.plan, planError: "" });
          return true;
        }
        if (result.error) set({ planError: result.error });
        return false;
      },
      repeatYesterday: () => {
        const s = get();
        if (!s.character || s.ending) return;
        const plan = s.yesterday[s.block];
        if (!plan) return;
        const error = s.pending.some((p) => p.remainingBlocks === 1)
          ? "Finish your commitment before replacing the plan."
          : plan.some(
                (p) =>
                  p.emailId ||
                  p.demarcheId ||
                  p.eventId ||
                  p.special ||
                  p.socialScene ||
                  p.outing !== undefined ||
                  p.crisis ||
                  p.job ||
                  p.done ||
                  (p.task &&
                    (p.step ? stepDone(s.missionSteps, p.task, p.step) : s.visit[p.task])) ||
                  p.remainingBlocks,
              )
            ? "Yesterday's plan contains completed or one-off commitments. Plan those again individually."
            : validatePlan(
                plan,
                s.block,
                s.economy,
                playerCapacity(s.character, s.energy, s.composure, s.alcohol, s.hangover).total,
              );
        if (error) {
          set({ planError: error });
          return;
        }
        set({ pending: structuredClone(plan), planError: "" });
      },
      requestSupplement: () => {
        const grant = supplement();
        get().queue({
          id: "supplement",
          source: "Capital supplement paperwork",
          text: `Capital approves ${money(grant.amount)}; funds arrive after ${grant.delay === 2 ? "two" : grant.delay} further blocks. HQ goodwill −${grant.goodwillCost}.`,
          kind: "work",
          timeCost: 1,
          special: "supplement",
          effects: { confidence: -grant.goodwillCost },
        });
      },
      raidReserve: () => {
        const s = get();
        const release = reserveRelease();
        if (!s.character || s.ending || s.economy.ringFence < release.amount) return;
        const meters = applyEffects(s.meters, { confidence: -release.goodwillCost });
        const text = `Released ${money(release.amount)} from visit reserves. Arrival procurement is underfunded; HQ goodwill −${release.goodwillCost}.`;
        set({
          economy: { ...s.economy, ringFence: s.economy.ringFence - release.amount },
          meters,
          ending: pickEnding(meters, false, s.visit),
          goodwillHistory: [
            ...s.goodwillHistory,
            recordGoodwillChange(s.meters, meters, {
              day: s.day,
              time: s.minute,
              source: "Visit reserve release",
              text,
              kind: "Decision",
            }),
          ],
          log: [...s.log, { day: s.day, time: s.minute, text }],
        });
      },
      removeDecision: (id) => {
        const job = get().pending.find((p) => p.id === id)?.job;
        if (job) {
          get().sendTeam(job, null);
          return;
        }
        set((s) =>
          id.startsWith("travel-")
            ? { planError: "The journey has already been made." }
            : s.pending.some((p) => p.id === id && (p.done || p.outing !== undefined))
              ? { planError: "This has already happened." }
              : s.pending.some((p) => p.id === id && p.remainingBlocks === 1)
                ? { planError: "This commitment is already in progress." }
                : { pending: s.pending.filter((p) => p.id !== id), planError: "" },
        );
      },
      answer: (id, action, interpreter) => {
        const s = get();
        const e = [...emails(), ...s.tutorHomework].find((x) => x.id === id);
        const o = e?.options[action];
        const cutoff = blocks()[s.block + 1]?.time ?? 24 * 60;
        if (
          !e ||
          !o ||
          (e.issuedBlock !== undefined && e.day === s.day && s.block < e.issuedBlock) ||
          !s.character ||
          !eligible(
            o,
            s.character.traits,
            computeStats(s.character.traits, s.character.statDrift),
            s.personnel.reputations,
            o.requiresLanguage && interpreter && o.requiresLanguage.language !== "communique"
              ? {
                  ...s.character.languages,
                  [o.requiresLanguage.language]: Math.max(
                    1,
                    s.character.languages?.[o.requiresLanguage.language] ?? 0,
                  ),
                }
              : s.character.languages,
          ) ||
          s.handled[id] ||
          absTime(s.day, cutoff - 1) < absTime(e.day, e.time)
        )
          return;
        const accident =
          action === "reply" &&
          s.character.traits.includes("replyall") &&
          accidentalReplyAll(s.seed, s.day, id);
        const actual = accident
          ? (e.options.replyall ?? {
              text: "Your reply reaches the entire distribution list. Capital requests an explanation of the subject line.",
              effects: { confidence: -2, sanity: -1 },
            })
          : o;
        const confirmed = parseStepRef(actual.confirmsStep);
        get().queue({
          id: `email-${id}`,
          kind: "email",
          source: e.subject,
          text: accident ? `${actual.text} (Reply-All Reflex: accidental reply all.)` : actual.text,
          effects: actual.effects,
          task: confirmed?.task,
          step: confirmed?.step,
          formal: actual.formal,
          favour: actual.favour,
          teaches: actual.teaches,
          traitChoice: actual.requiresTrait,
          languageGate: actual.requiresLanguage,
          interpreter:
            actual.requiresLanguage &&
            (s.character.languages?.[actual.requiresLanguage.language] ?? 0) === 0
              ? interpreter
              : undefined,
          counts: actual.counts,
          statDrift: actual.statDrift,
          emailId: id,
          emailAction: accident ? "replyall" : action,
          recall: accident ? o : undefined,
        });
      },
      recall: (id) => {
        const s = get();
        const item = s.pending.find((p) => p.emailId === id && p.recall);
        if (!item?.recall) return;
        const original = item.recall;
        const confirmed = parseStepRef(original.confirmsStep);
        const restored = resolveStep(s, {
          ...item,
          text: `${original.text} (Accidental reply recalled.)`,
          effects: original.effects,
          task: confirmed?.task,
          step: confirmed?.step,
          stepCost: undefined,
          cashCost: undefined,
          formal: original.formal,
          favour: original.favour,
          teaches: original.teaches,
          traitChoice: original.requiresTrait,
          languageGate: original.requiresLanguage,
          counts: [...(original.counts ?? []), "recalls", "replyall_accidents"],
          emailAction: "reply" as const,
          recall: undefined,
          timeCost: 2,
        });
        if (typeof restored === "string") {
          set({ planError: restored });
          return;
        }
        const plan = s.pending.map((p) => (p === item ? restored : p));
        const error = validatePlan(
          plan,
          s.block,
          s.economy,
          playerCapacity(s.character, s.energy, s.composure, s.alcohol, s.hangover).total,
        );
        if (error) {
          set({ planError: error });
          return;
        }
        set({ pending: plan, planError: "" });
      },
      advance: () => {
        const s = get();
        if (!s.character || s.ending) return;
        // What the team brought back is looked at before the day goes on.
        if (s.team?.play.now) return;
        // A crisis answer is checked again, and costs what the store says it costs.
        if (s.pending.some((p) => p.crisis)) {
          const item = s.pending.find((p) => p.crisis)!;
          const checked = checkCrisis(s, item);
          if (checked.error !== undefined) {
            set({ planError: checked.error });
            return;
          }
        }
        const invalid = validatePlan(
          s.pending,
          s.block,
          s.economy,
          playerCapacity(s.character, s.energy, s.composure, s.alcohol, s.hangover).total,
        );
        if (invalid) {
          set({ planError: invalid });
          return;
        }
        const economy = { ...s.economy };
        let personalFunds = s.personalFunds;
        let tutorFees = s.tutorFees;
        let tutorIgnored = s.tutorIgnored;
        let firstIgnoreUsed = s.firstIgnoreUsed;
        let examAttempts = s.character.examAttempts ?? 0;
        const tutorHomework = [...s.tutorHomework];
        const languages: Record<string, number> = { bellaluxian: 3, ...s.character.languages };
        const languageProgress = { ...s.character.languageProgress };
        const missionSteps: MissionProgress = Object.fromEntries(
          Object.entries(s.missionSteps).map(([task, ids]) => [task, [...ids]]),
        );
        let setbacksApplied = [...s.setbacksApplied];
        const stats = computeStats(s.character.traits, s.character.statDrift);
        const personnelCounts: Record<string, number> = {};
        const count = (key: string, n = 1) => {
          personnelCounts[key] = (personnelCounts[key] ?? 0) + n;
        };
        const drift = { ...s.personnel.drift };
        let hangover = s.block === 0 ? false : s.hangover;
        const visit = { ...s.visit };
        let meters = { ...s.meters },
          score = s.score,
          energy = s.energy,
          composure = s.composure,
          alcohol = Math.max(0, s.alcohol - 1);
        const colleagues = structuredClone(s.colleagues),
          relationships = { ...s.relationships },
          handled = { ...s.handled };
        const discoveredTraits = { ...s.discoveredTraits };
        const knownRelationships = [...s.knownRelationships];
        const playerPairChanges = [...s.playerPairChanges];
        const metPeople = [...s.metPeople];
        const history = [...s.goodwillHistory],
          results: LogEntry[] = [],
          completedEvents = [...s.completedEvents],
          storyFlags = [...s.storyFlags],
          storyFlagDays = { ...s.storyFlagDays },
          storyOutcomes = { ...s.storyOutcomes };
        const favours = structuredClone(s.favours);
        const knownFacts = [...s.knownFacts];
        const demarcheProgress = structuredClone(s.demarches);
        let unrequestedDemarches = s.unrequestedDemarches;
        const stepQualities = structuredClone(s.stepQualities);
        const usedRoutes = { ...s.usedRoutes };
        const spentRoutes = structuredClone(s.spentRoutes);
        const routeDeliveries = structuredClone(s.routeDeliveries);
        const favourCalls = structuredClone(s.favourCalls);
        const routeHistory = [...s.routeHistory];
        let routeChanges = s.routeChanges;
        let delayedRouteEffects = structuredClone(s.delayedRouteEffects);
        const crisis = activeCrisis(s);
        const crisisAnswer = s.pending.find((p) => p.crisis)?.crisis;
        const record = (
          source: string,
          text: string,
          effects: Effects,
          kind: GoodwillChange["kind"] = "Outcome",
          at: { day: number; time: number } = { day: s.day, time: s.minute },
        ) => {
          const before = meters;
          meters = applyEffects(before, effects, ceilings(storyFlags));
          history.push(recordGoodwillChange(before, meters, { ...at, source, text, kind }));
          results.push({ ...at, text });
        };
        const completeStep = (
          task: string,
          step: string,
          quality: "good" | "adequate",
          completedDay = s.day,
        ) => {
          if (stepDone(missionSteps, task, step)) return;
          missionSteps[task] = [...(missionSteps[task] ?? []), step];
          spendGroundwork(storyFlags, task, step);
          stepQualities[task] = { ...stepQualities[task], [step]: quality };
          economy.missionReserve = missionReserve(missionSteps);
          if (taskComplete(missionSteps, task)) {
            if (!visit[task]) score += 10;
            visit[task] = true;
            results.push({
              day: completedDay,
              time: s.minute,
              text: `${activeChapter().manifest.missionTasks[task] ?? task}: confirmed in full.`,
            });
          }
        };
        /** A way used for a step that has to be done again is spent, unless it was the official one. */
        const dropRoute = (task: string, step: string, id: string | undefined) => {
          const key = `${task}.${step}`;
          const route = findStep(task, step)?.routes?.find((r) => r.id === id);
          if (route && route.kind !== "official") {
            spentRoutes[key] = [...new Set([...(spentRoutes[key] ?? []), route.id])];
            routeChanges++;
          }
          delete usedRoutes[key];
        };
        const reopenDone = (task: string, step: string) => {
          dropRoute(task, step, usedRoutes[`${task}.${step}`]);
          delete stepQualities[task]?.[step];
        };
        const cancelDelivery = (task: string, step: string) => {
          const delivery = routeDeliveries[`${task}.${step}`];
          if (!delivery) return false;
          dropRoute(task, step, delivery.route);
          delete routeDeliveries[`${task}.${step}`];
          return true;
        };
        let ending: Ending | null = null;
        for (const row of capacityLedger(
          s.pending,
          s.block,
          playerCapacity(s.character, s.energy, s.composure, s.alcohol, s.hangover).total,
        )) {
          if (row.displaced > 0 && row.id !== "self") {
            const c = colleagues[row.id];
            if (c) c.fatigue = clamp(c.fatigue + row.displaced * 10);
            record(
              "Baseline duties",
              `${firstName(row.id)}: ${row.displaced} DP of routine duties displaced. Backlog grows; fatigue rises.`,
              { morale: -row.displaced, confidence: -row.displaced },
            );
          }
        }
        // The favour is called in before anything else in the block can want it.
        const favourStake = crisis?.stakes.find((x) => x.id === crisisAnswer?.favour);
        if (favourStake?.favourFrom) {
          const who = favourStake.favourFrom;
          favours.owedToYou[who] = Math.max(0, (favours.owedToYou[who] ?? 0) - 1);
        }
        for (const p of s.pending) {
          // The team's jobs have their own results, and what the player did in person had its own.
          if (p.crisis || p.job || p.done) {
            energy = clamp(energy - 5 * playerTime(p));
            continue;
          }
          if (p.examAnswers) {
            examAttempts++;
            const host = activeChapter().manifest.hostLanguage;
            const exam = host?.exam;
            if (host && exam) {
              const score = p.examAnswers.filter(
                (answer) =>
                  exam.questions.find((question) => question.id === answer.question)?.answers[
                    answer.answer
                  ]?.correct,
              ).length;
              const passed = score >= 4;
              storyFlags.push(`language-exam:${passed ? "pass" : "fail"}`);
              if (passed) {
                languages[host.id] = 4;
                languageProgress[host.id] = 0;
                count("language_exam_passed");
                count("formal");
              }
              const line =
                score === 5
                  ? exam.lines?.pass
                  : score === 4
                    ? exam.lines?.narrow
                    : score <= 1
                      ? exam.lines?.spectacular
                      : exam.lines?.fail;
              const callback =
                !passed && s.character.bio.includes("failed the diplomatic entrance exam twice")
                  ? " Personnel notes that this examination was not conducted by the previous examiner."
                  : "";
              const text = `${exam.examiner}: ${score}/5. ${line ?? (passed ? "Passed." : "Not passed.")}${callback}`;
              results.push({ day: s.day, time: s.minute, text });
              tutorHomework.push({
                id: `language-exam-result-${s.turn}`,
                day: s.day,
                time: s.minute,
                from: passed ? "Capital · Personnel Directorate" : exam.examiner,
                subject: passed
                  ? "Language qualification confirmed"
                  : "Language examination result",
                body: passed
                  ? `Capital confirms your ${host.name} qualification and allowance. ${text}`
                  : text,
                options: {},
                ignore: { text: "", effects: {} },
              });
            }
          }
          if (p.languageLesson) {
            const host = activeChapter().manifest.hostLanguage;
            const teacher = host?.teachers?.find((item) => item.id === p.languageLesson);
            if (host && teacher && personalFunds >= teacher.fee) {
              if (teacher.id === "fixer" && !storyFlags.includes("language-slang"))
                storyFlags.push("language-slang");
              count(`language_lesson_${teacher.id}`);
              personalFunds -= teacher.fee;
              tutorFees += teacher.fee;
              if (
                teacher.id === "tutor" &&
                (!p.lessonLanguage || p.lessonLanguage === host.id) &&
                host.homework &&
                s.day < activeChapter().manifest.days
              ) {
                const copy = host.homework;
                tutorHomework.push({
                  id: `tutor-homework-${s.turn}`,
                  day: s.day + 1,
                  time: activeChapter().manifest.blocks[0].time,
                  from: copy.from,
                  subject: copy.subject,
                  body: copy.body,
                  options: { reply: { text: copy.reply, effects: {} } },
                  ignore: { text: copy.ignore, effects: {} },
                });
              }
              const language = p.lessonLanguage ?? host.id;
              const learned = learnLanguage(
                languages[language] ?? 0,
                languageProgress[language] ?? 0,
                Math.max(
                  1,
                  teacher.points +
                    (teacher.id === "fixer" && (languages[language] ?? 0) === 0 ? 1 : 0) -
                    (teacher.id === "tutor" ? tutorIgnored : 0),
                ) + (s.character.traits.includes("ear-accents") ? 1 : 0),
              );
              const levelBefore = languages[language] ?? 0;
              languages[language] = learned.level;
              languageProgress[language] = learned.progress;
              results.push({
                day: s.day,
                time: s.minute,
                text: lessonReport(
                  language === host.id ? host.name : "Communiqué",
                  levelBefore,
                  learned,
                ),
              });
            }
          }
          if (p.eventId) {
            const person = campaign().characters.find((c) => c.id === (p.contact ?? p.worker));
            if (person && !metPeople.includes(person.id)) {
              metPeople.push(person.id);
              discoveredTraits[person.id] = person.traits.slice(0, 1);
              const colleague = colleagues[person.id];
              if (colleague)
                colleague.trust = clamp(
                  colleague.trust + firstImpression(person, s.character.traits, stats),
                );
            }
          }
          const relationshipEvent = campaign().events.find(
            (event) => event.id === p.eventId,
          )?.relationshipGate;
          if (relationshipEvent) {
            const key = pairKey(relationshipEvent.a, relationshipEvent.b);
            if (!knownRelationships.includes(key)) knownRelationships.push(key);
          }
          if (
            p.eventId &&
            p.eventChoice === "attend" &&
            activeChapter().invitations.some((i) => i.id === p.eventId)
          ) {
            for (const item of campaign().gossip ?? [])
              if (
                item.source === "reception" &&
                item.day <= s.day &&
                !knownFacts.includes(`gossip:${item.id}`)
              )
                knownFacts.push(`gossip:${item.id}`);
          }
          if (p.gossipId && p.gossipAction && p.worker) {
            const item = (campaign().gossip ?? []).find((g) => g.id === p.gossipId);
            if (
              item &&
              knownFacts.includes(`gossip:${item.id}`) &&
              !storyFlags.includes(`gossip:${item.id}:${p.gossipAction}`)
            ) {
              storyFlags.push(`gossip:${item.id}:${p.gossipAction}`);
              if (p.gossipAction === "pass") {
                const truth = knownFacts.includes(`gossip-garbled:${item.id}`)
                  ? "false"
                  : item.truth;
                count("gossip_passed");
                const key = pairKey(p.worker, item.subject);
                if (p.worker !== item.subject) {
                  relationships[key] = clamp(
                    (relationships[key] ?? 50) + (truth === "true" ? 4 : -6),
                  );
                  if (!playerPairChanges.includes(key)) playerPairChanges.push(key);
                }
                if (!knownRelationships.includes(key)) knownRelationships.push(key);
                const listener = colleagues[p.worker];
                if (listener) listener.trust = clamp(listener.trust + 2);
                if (truth !== "true") {
                  record("Gossip", "Capital receives a correction to the correction.", {
                    confidence: -item.sensitivity - 1 - (item.source === "press" ? 2 : 0),
                  });
                  storyFlags.push(`gossip:false:${item.id}`);
                }
                delayedRouteEffects.push({
                  dueDay: s.day + 1,
                  trust: { [item.subject]: truth === "true" ? -1 : -3 },
                  flag: `gossip-reached-${item.id}`,
                });
                results.push({
                  day: s.day,
                  time: s.minute,
                  text:
                    truth === "true"
                      ? "The story travels faster than the minutes."
                      : "The story proves unreliable. Capital receives a correction to the correction.",
                });
              } else {
                const penalty = missedEffects({ confidence: -item.sensitivity }, stats.deniability);
                record(
                  "Gossip",
                  "You deny hearing the story; the minutes record no denial.",
                  penalty,
                );
              }
            }
          }
          if (p.kind === "dialogue" && p.worker) {
            const person = campaign().characters.find((c) => c.id === p.worker);
            if (person) discoveredTraits[person.id] = [...person.traits];
            if (p.pairTarget) {
              const key = pairKey(p.worker, p.pairTarget);
              if (!knownRelationships.includes(key)) knownRelationships.push(key);
            }
          }
          economy.funds -= decisionCash(p) - (p.stepCost ?? 0);
          if ((p.effects.budget ?? 0) > 0) economy.funds += (p.effects.budget ?? 0) * 100;
          if (p.remainingBlocks && p.remainingBlocks > 1) {
            if (p.demarcheId) {
              demarcheProgress[p.demarcheId] = {
                status: "in-progress",
                coordinated: true,
                deliveryPending: true,
              };
              results.push({
                day: s.day,
                time: s.minute,
                text: `${p.source}: a letterhead dispute delays delivery until the next block.`,
              });
              energy = clamp(energy - 5 * playerTime(p));
            } else {
              results.push({
                day: s.day,
                time: s.minute,
                text: `${p.source}: first block spent on the course; the next block is reserved.`,
              });
              energy = clamp(energy - 10);
            }
            continue;
          }
          if (p.demarcheId && p.demarcheRoute) {
            const instruction = demarcheAt(p.demarcheId);
            if (!instruction) continue;
            if (p.demarcheRoute === "coordinate") {
              demarcheProgress[instruction.id] = { status: "in-progress", coordinated: true };
              record(
                instruction.subject,
                "The EU coordination note is agreed; the letterhead remains under discussion.",
                {},
              );
              energy = clamp(energy - 5);
              continue;
            }
            const route = instruction.routes.find((item) => item.kind === p.demarcheRoute);
            if (!route) continue;
            const worker = p.worker;
            const succeeded =
              route.kind !== "colleague" ||
              (!!worker &&
                delegationSucceeds(
                  worker,
                  "programme",
                  colleagues,
                  relationships,
                  undefined,
                  s.block,
                  "programme",
                ));
            const partnerTrust =
              ((colleagues["eu-france"]?.trust ?? 50) + (colleagues["eu-germany"]?.trust ?? 50)) /
              2;
            const outcome = resolveDemarche(instruction, route, {
              day: s.day,
              block: s.block,
              traits: s.character.traits,
              statDrift: s.character.statDrift,
              recipientTrust: colleagues[instruction.recipient]?.trust ?? 0,
              euTrust: colleagues["eu"]?.trust ?? 0,
              partnerTrust,
              facts: knownFacts,
              ...(worker ? { worker } : {}),
              delegationSucceeded: succeeded,
              delayApplied: p.remainingBlocks === 1,
              hostLanguageLevel:
                s.character.languages?.[activeChapter().manifest.hostLanguage?.id ?? ""] ?? 0,
              interpreter: !!p.interpreter,
            });
            if (p.languageGate && p.languageGate.language !== "communique") {
              const level = languages[p.languageGate.language] ?? 0;
              count("language_attempt");
              const error =
                !p.interpreter &&
                mistranslates(
                  s.seed,
                  `${s.day}:${s.block}:${p.id}`,
                  level,
                  s.character.traits.includes("false-friend"),
                );
              const learned = learnLanguage(
                level,
                languageProgress[p.languageGate.language] ?? 0,
                error ? 2 : 1,
              );
              languages[p.languageGate.language] = learned.level;
              languageProgress[p.languageGate.language] = learned.progress;
              if (error) {
                count("language_error");
                const table = activeChapter().manifest.hostLanguage?.mistranslations ?? [];
                outcome.text =
                  table[
                    languageRoll(
                      s.seed,
                      s.character.traits.includes("false-friend")
                        ? "false-friend"
                        : `${p.id}:error`,
                    ) % table.length
                  ] ?? "The intended meaning does not arrive.";
                outcome.quality = "failed";
                outcome.confidence = -2;
                outcome.goodwill = -2;
                outcome.trust = -1;
              }
            }
            for (const key of route.counts ?? []) count(key);
            if (route.statDrift) {
              drift[route.statDrift.stat] =
                (drift[route.statDrift.stat] ?? 0) + route.statDrift.delta;
              results.push({
                day: s.day,
                time: s.minute,
                text: `Personnel file: ${route.statDrift.stat} ${route.statDrift.delta > 0 ? "+" : ""}${route.statDrift.delta}.`,
              });
            }
            if (route.kind === "self") count("demarche_self");
            if (outcome.incident) count("protocol_incidents");
            const traitOption = instruction.traitOptions?.find(
              (option) => option.id === p.demarcheTrait,
            );
            const gossipOption = instruction.gossipOptions?.find(
              (option) => option.id === p.demarcheTrait,
            );
            const incident = outcome.incident
              ? ` Protocol incident${worker === "maxim" ? ": Maxim reports from the wrong ministry" : ": the messenger was below the required level"}.`
              : "";
            record(
              instruction.subject,
              `${outcome.text}${incident} ${instruction.report[outcome.quality]}${traitOption ? ` ${traitOption.result}` : ""}${gossipOption ? ` ${gossipOption.result}` : ""}`,
              { confidence: outcome.confidence, goodwill: outcome.goodwill },
            );
            const recipient = colleagues[instruction.recipient];
            if (recipient) recipient.trust = clamp(recipient.trust + outcome.trust);
            if (worker && colleagues[worker])
              colleagues[worker].fatigue = clamp(colleagues[worker].fatigue + 10);
            if (outcome.quality === "good")
              favours.owedToYou[instruction.recipient] =
                (favours.owedToYou[instruction.recipient] ?? 0) + 1;
            const leak = `demarche-${instruction.id}-leak`;
            if (!storyFlags.includes(leak)) storyFlags.push(leak);
            if (outcome.incident) storyFlags.push(`demarche-${instruction.id}-incident`);
            if (traitOption)
              storyFlags.push(`trait:${traitOption.requiresTrait}:${instruction.id}`);
            demarcheProgress[instruction.id] = {
              status: "delivered",
              quality: outcome.quality,
              route: route.kind,
              incident: outcome.incident,
              resolvedDay: s.day,
              resolvedBlock: s.block,
              ...(worker ? { worker } : {}),
            };
            energy = clamp(energy - 5 * playerTime(p));
            ending = pickEnding(meters, false, visit);
            if (ending) break;
            continue;
          }
          if (p.special === "supplement") {
            economy.supplementUsed = true;
            economy.supplementDue = s.turn + 1 + supplement().delay;
          }
          let success = true;
          const stepDef = p.task && p.step ? findStep(p.task, p.step) : undefined;
          const route = p.route ? stepDef?.routes?.find((r) => r.id === p.route) : undefined;
          if (p.kind === "work" && p.worker && p.task)
            success = delegationSucceeds(
              p.worker,
              p.task,
              colleagues,
              relationships,
              p.partner,
              s.block,
              stepDef?.skill ?? p.task,
            );
          let text = success
            ? p.kind === "work" && stepDef
              ? `${p.source}: ${route?.result ?? stepDef.result}`
              : p.text
            : `${p.source}: work stalled. Check skills, fatigue, trust and cooperation before reassigning.`;
          let translationError = false;
          let slangError = false;
          let translationCost = 2;
          if (p.languageGate && p.languageGate.language !== "communique") {
            const level = languages[p.languageGate.language] ?? 0;
            translationCost = level === 2 ? 3 : 2;
            count("language_attempt");
            slangError =
              !p.interpreter &&
              !!p.formal &&
              storyFlags.includes("language-slang") &&
              level < 3 &&
              languageRoll(s.seed, `${p.id}:slang`) % 3 === 0;
            translationError =
              (p.interpreter === "maxim" &&
                languageRoll(s.seed, `${s.day}:${s.block}:${p.id}:maxim`) % 4 === 0) ||
              (!p.interpreter &&
                (slangError ||
                  mistranslates(
                    s.seed,
                    `${s.day}:${s.block}:${p.id}`,
                    level,
                    s.character.traits.includes("false-friend"),
                  )));
            const learned = learnLanguage(
              level,
              languageProgress[p.languageGate.language] ?? 0,
              translationError ? 2 : 1,
            );
            languages[p.languageGate.language] = learned.level;
            languageProgress[p.languageGate.language] = learned.progress;
            if (p.interpreter)
              results.push({
                day: s.day,
                time: s.minute,
                text:
                  p.interpreter === "sola"
                    ? "Sola translates precisely."
                    : p.interpreter === "anselm"
                      ? "Anselm improves your remarks while translating."
                      : "Maxim offers a confident approximation.",
              });
            if (translationError) {
              count("language_error");
              const host = activeChapter().manifest.hostLanguage;
              const table = (slangError ? host?.formalSlang : host?.mistranslations) ?? [];
              text =
                table[
                  languageRoll(
                    s.seed,
                    s.character.traits.includes("false-friend") ? "false-friend" : `${p.id}:error`,
                  ) % table.length
                ] ?? "Your intended meaning fails to arrive.";
              success = false;
            }
          }
          const formal = success && p.formal ? formalBonus(stats.gravitas) : 0;
          const routeEffects: Effects = {};
          for (const key of ["confidence", "goodwill", "morale", "sanity"] as const) {
            const amount = route?.effects?.[key];
            if (amount !== undefined) routeEffects[key] = (p.effects[key] ?? 0) + amount;
          }
          const effects = success
            ? {
                ...p.effects,
                ...routeEffects,
                ...(formal
                  ? { confidence: (routeEffects.confidence ?? p.effects.confidence ?? 0) + formal }
                  : {}),
              }
            : translationError
              ? { goodwill: -translationCost }
              : { confidence: -2, morale: -1 };
          if (formal) text += ` (Gravitas +${formal} HQ goodwill)`;
          record(p.source, text, effects);
          if (success) {
            for (const key of p.counts ?? []) count(key);
            if (p.statDrift) {
              drift[p.statDrift.stat] = (drift[p.statDrift.stat] ?? 0) + p.statDrift.delta;
              results.push({
                day: s.day,
                time: s.minute,
                text: `Personnel file: ${p.statDrift.stat} ${p.statDrift.delta > 0 ? "+" : ""}${p.statDrift.delta}.`,
              });
            }
            if (p.drinks) count("drinks");
            if (p.recall) count("replyall_accidents");
            if (route?.kind === "money") count("money_routes");
          }
          if (success && p.task && stepDef && p.step) {
            // A step is done once; a second decision on it (a mail after the work) changes nothing.
            if (!stepDone(missionSteps, p.task, p.step)) {
              const paid = route
                ? route.fromGeneralFunds
                  ? 0
                  : route.cash
                : stepCash(stepDef, p.task, setbacksApplied);
              economy.funds -= paid;
              if (route) {
                const key = `${p.task}.${p.step}`;
                usedRoutes[key] = route.id;
                routeHistory.push({
                  task: p.task,
                  step: p.step,
                  route: route.id,
                  kind: route.kind,
                });
                const whoToSpend = routeFavourToSpend(route, routeContext(s, p.task, p.step));
                if (whoToSpend) {
                  const who = whoToSpend;
                  favours.owedToYou[who] = Math.max(0, (favours.owedToYou[who] ?? 0) - 1);
                }
                if (route.consequences?.oweFavour) {
                  count("favours_owed");
                  const who = route.consequences.oweFavour;
                  favours.youOwe[who] = (favours.youOwe[who] ?? 0) + 1;
                  favourCalls.push({ character: who, dueDay: Math.min(lastDay(), s.day + 2) });
                }
                if (route.consequences?.flag && !storyFlags.includes(route.consequences.flag))
                  storyFlags.push(route.consequences.flag);
                if (route.consequences?.delayed) {
                  const delayed = route.consequences.delayed;
                  delayedRouteEffects.push({
                    dueDay: delayed.day,
                    ...(delayed.flag ? { flag: delayed.flag } : {}),
                    ...(delayed.trust ? { trust: delayed.trust } : {}),
                  });
                }
                for (const [who, delta] of Object.entries(route.consequences?.trust ?? {}))
                  if (colleagues[who]) colleagues[who].trust = clamp(colleagues[who].trust + delta);
                if (route.days > 0)
                  routeDeliveries[key] = { route: route.id, dueDay: s.day + route.days };
                else completeStep(p.task, p.step, route.quality);
              } else completeStep(p.task, p.step, "good");
            }
          } else if (success && p.task && !p.step) {
            // A decision queued before the steps existed: it confirmed the whole task.
            if (!visit[p.task]) score += 10;
            visit[p.task] = true;
            missionSteps[p.task] = stepsOf(p.task).map((x) => x.id);
            economy.missionReserve = missionReserve(missionSteps);
          }
          const rewardKey = `reward:${p.source}`;
          if (success && !storyFlags.includes(rewardKey)) {
            score += p.score ?? 0;
            storyFlags.push(rewardKey);
          }
          energy = clamp(energy + (p.energy ?? -5 * playerTime(p)));
          composure = clamp(composure + (p.composure ?? 0));
          if (p.drinks) {
            alcohol = Math.min(5, alcohol + 2);
            if (s.block === 3 && s.character.traits.includes("liver")) hangover = true;
            results.push({
              day: s.day,
              time: s.minute,
              text: "You drank alcohol. Its effect on your DP begins next block and fades over time.",
            });
          }
          if (p.worker && colleagues[p.worker]) {
            const c = colleagues[p.worker];
            const socialRepeat = p.kind === "social" && storyFlags.includes(`social:${p.worker}`);
            if (c) {
              const base = translationError
                ? -1
                : socialRepeat && (p.trust ?? 0) > 0
                  ? 1
                  : (p.trust ?? 0);
              const person = campaign().characters.find((item) => item.id === p.worker);
              const scaled = person
                ? trustModifier(
                    person,
                    p.kind === "social" ? charmGain(base, stats.charm) : base,
                    s.character.traits,
                  )
                : base;
              const host = ["protocol", "golf", "port-officer"].includes(p.worker);
              const namedrop =
                host &&
                s.character.traits.includes("namedrop") &&
                (p.kind === "social" || p.kind === "dialogue") &&
                scaled > 0
                  ? 1
                  : 0;
              const liver = p.kind === "social" ? socialBonus(stats.liver, !!p.drinks) : 0;
              const interpreterBonus = p.interpreter === "anselm" && !translationError ? 1 : 0;
              const textbook =
                host && s.character.traits.includes("old-textbook")
                  ? (person?.age ?? 0) >= 60
                    ? 1
                    : -1
                  : 0;
              const fluent =
                host &&
                (languages[activeChapter().manifest.hostLanguage?.id ?? ""] ?? 0) >= 3 &&
                scaled > 0
                  ? 1
                  : 0;
              const lastSpeaker = storyFlags.find((flag) =>
                flag.startsWith("last-language-speaker:"),
              );
              const mimics =
                p.kind === "dialogue" && s.character.traits.includes("ear-accents") && lastSpeaker
                  ? lastSpeaker === `last-language-speaker:${p.worker}`
                    ? 1
                    : -1
                  : 0;
              c.trust = clamp(
                c.trust + scaled + namedrop + liver + textbook + fluent + mimics + interpreterBonus,
              );
              if (p.kind === "dialogue" && s.character.traits.includes("ear-accents")) {
                const index = storyFlags.findIndex((flag) =>
                  flag.startsWith("last-language-speaker:"),
                );
                if (index >= 0) storyFlags.splice(index, 1);
                storyFlags.push(`last-language-speaker:${p.worker}`);
              }
              c.fatigue = clamp(
                c.fatigue + (p.kind === "work" ? 18 : p.kind === "social" ? -12 : 0),
              );
              const factors = [
                scaled !== base ? `Charm ${scaled - base > 0 ? "+" : ""}${scaled - base}` : "",
                namedrop ? "Name-dropper +1" : "",
                liver ? "Liver +1" : "",
                textbook ? `Textbook ${textbook > 0 ? "+" : ""}${textbook}` : "",
                fluent ? "Working language +1" : "",
                mimics ? `Mimicry ${mimics > 0 ? "+" : ""}${mimics}` : "",
                interpreterBonus ? "Anselm +1" : "",
              ].filter(Boolean);
              if (factors.length)
                results.push({
                  day: s.day,
                  time: s.minute,
                  text: `${p.source}: trust ${scaled + namedrop + liver + textbook + fluent + mimics + interpreterBonus >= 0 ? "+" : ""}${scaled + namedrop + liver + textbook + fluent + mimics + interpreterBonus} (${factors.join(", ")}).`,
                });
            }
            if (p.kind === "social") storyFlags.push(`social:${p.worker}`);
          }
          if (p.kind === "work" && p.task && p.partner && p.partner !== p.worker) {
            const teammate = colleagues[p.partner];
            if (teammate) teammate.fatigue = clamp(teammate.fatigue + 18);
            const a = campaign().characters.find((person) => person.id === p.worker);
            const b = campaign().characters.find((person) => person.id === p.partner);
            if (a && b) {
              const key = pairKey(a.id, b.id);
              const change = teamworkChange(a, b);
              relationships[key] = clamp((relationships[key] ?? 50) + change);
              if (change && !playerPairChanges.includes(key)) playerPairChanges.push(key);
            }
          }
          if (p.contact && colleagues[p.contact]) {
            const contact = colleagues[p.contact];
            if (contact) {
              const before = contact.trust;
              const base = p.contactTrust ?? 0;
              const scaled = charmGain(base, stats.charm);
              contact.trust = clamp(contact.trust + scaled);
              const change = contact.trust - before;
              if (change) {
                const name =
                  campaign().characters.find((person) => person.id === p.contact)?.name ??
                  p.contact;
                results.push({
                  day: s.day,
                  time: s.minute,
                  text: `${name}: trust ${change > 0 ? "+" : ""}${change} (${before} → ${contact.trust})${scaled !== base ? ` (Charm ${scaled - base > 0 ? "+" : ""}${scaled - base})` : ""}.`,
                });
              }
            }
          }
          if (p.traitChoice === "namedrop" && colleagues["journalist"]) {
            const ruth = colleagues["journalist"];
            const before = ruth.trust;
            ruth.trust = clamp(before - 2);
            results.push({
              day: s.day,
              time: s.minute,
              text: `Ruth Vale: trust ${ruth.trust - before} (Name-dropper; ${before} → ${ruth.trust}).`,
            });
          }
          if (p.pair && p.worker) {
            const legacyTargets: Record<string, string> = {
              "sola:translator": "bianca",
              "development:sola": "sola",
              "bianca:spreadsheets": "press",
            };
            const other =
              p.pairTarget ?? (p.dialogueTopic ? legacyTargets[p.dialogueTopic] : p.partner);
            if (other && other !== p.worker && colleagues[other]) {
              const key = pairKey(p.worker, other);
              relationships[key] = clamp((relationships[key] ?? 50) + p.pair);
              if (!playerPairChanges.includes(key)) playerPairChanges.push(key);
              if (!knownRelationships.includes(key)) knownRelationships.push(key);
            }
          }
          if (p.traitChoice && success)
            storyFlags.push(
              `trait:${p.traitChoice}:${p.eventId ?? p.emailId ?? p.dialogueTopic ?? p.source}`,
            );
          if (
            success &&
            p.favour &&
            !(p.dialogueTopic && storyFlags.includes(`dialogue:${p.dialogueTopic}`))
          ) {
            const { character, delta } = p.favour;
            favours.owedToYou[character] = Math.max(0, (favours.owedToYou[character] ?? 0) + delta);
          }
          if (success && p.teaches && !knownFacts.includes(p.teaches)) knownFacts.push(p.teaches);
          if (success && p.groundwork) {
            addGroundwork(storyFlags, p.groundwork, p.worker);
            if (stepDone(missionSteps, p.groundwork.task, p.groundwork.step))
              results.push({
                day: s.day,
                time: s.minute,
                text: `${stepName(p.groundwork)} is already done. The groundwork is kept in case it is reopened.`,
              });
          }
          if (p.emailId && p.recall && p.emailAction === "replyall")
            storyFlags.push(`trait-accident:replyall:${p.emailId}`);
          if (
            p.eventId === "fuel-quay" &&
            (p.eventChoice === "buy" || p.eventChoice === "coordinate")
          )
            storyFlags.push("fuel-protected");
          if (p.emailId) {
            handled[p.emailId] = p.emailAction ?? "reply";
            const host = activeChapter().manifest.hostLanguage;
            if (host && p.emailId.startsWith("tutor-homework-") && p.emailAction === "reply") {
              const learned = learnLanguage(
                languages[host.id] ?? 0,
                languageProgress[host.id] ?? 0,
                1,
              );
              languages[host.id] = learned.level;
              languageProgress[host.id] = learned.progress;
            }
          }
          if (p.eventId && !completedEvents.includes(p.eventId)) {
            completedEvents.push(p.eventId);
            storyOutcomes[p.eventId] = {
              status: "chosen",
              ...(p.eventChoice ? { choice: p.eventChoice } : {}),
            };
          }
          if (p.eventId?.startsWith("call-in-") && success) {
            const who = p.eventId.slice("call-in-".length);
            favours.youOwe[who] = Math.max(0, (favours.youOwe[who] ?? 0) - 1);
            const index = favourCalls.findIndex(
              (call) => call.character === who && call.dueDay <= s.day,
            );
            if (index >= 0) favourCalls.splice(index, 1);
          }
          if (p.flag?.startsWith("menu-")) {
            for (let i = storyFlags.length - 1; i >= 0; i--)
              if (storyFlags[i]?.startsWith("menu-")) storyFlags.splice(i, 1);
          }
          if (p.flag && !storyFlags.includes(p.flag)) {
            storyFlags.push(p.flag);
            storyFlagDays[p.flag] = s.day;
          }
          if (p.dialogueTopic && !storyFlags.includes(`dialogue:${p.dialogueTopic}`))
            storyFlags.push(`dialogue:${p.dialogueTopic}`);
          if (
            p.id.startsWith("travel-") &&
            p.location === "ministry" &&
            s.character.traits.includes("demarche")
          ) {
            const pool = activeChapter().demarches.unrequested;
            const extra = pool[(s.seed + unrequestedDemarches) % pool.length];
            if (extra) {
              unrequestedDemarches++;
              storyFlags.push(`trait:demarche:${extra.id}`);
              record("Unrequested démarche", extra.text, extra.effects);
            }
          }
          ending = pickEnding(meters, false, visit);
          if (ending) break;
        }
        if (!ending && crisis) {
          const name = (id: string) => firstName(id);
          const saved = new Set(crisisAnswer?.saved ?? []);
          const kind = crisisAnswer ? "Outcome" : "Missed instruction";
          if (!crisisAnswer)
            results.push({
              day: s.day,
              time: s.minute,
              text: `${crisis.title}: nobody answered. All three are lost.`,
            });
          const trust = (changes: Record<string, number> | undefined) => {
            for (const [who, delta] of Object.entries(changes ?? {})) {
              const person = colleagues[who];
              if (person) person.trust = clamp(person.trust + delta);
            }
          };
          const later = crisesOf().some(
            (x) => x.day > crisis.day || (x.day === crisis.day && x.block > crisis.block),
          );
          const surcharge = later && rescueCost(crisis, storyFlags) < MAX_RESCUE_DP;
          // What is saved is applied first, so that a new ceiling cannot swallow it.
          const ordered = [...crisis.stakes].sort(
            (a, b) => Number(saved.has(b.id)) - Number(saved.has(a.id)),
          );
          for (const stake of ordered) {
            if (saved.has(stake.id)) {
              storyFlags.push(crisisFlag(crisis.id, "saved", stake.id));
              storyFlagDays[crisisFlag(crisis.id, "saved", stake.id)] = s.day;
              trust(stake.savedTrust);
              record(
                stake.label,
                `${stake.label} (saved${crisisAnswer?.favour === stake.id ? " by a favour" : ""}). ${stake.saved}`,
                stake.savedEffects ?? {},
                kind,
              );
              continue;
            }
            const effects = crisisAnswer
              ? (stake.lostEffects ?? {})
              : missedEffects(stake.lostEffects ?? {}, stats.deniability);
            const before = ceilings(storyFlags);
            let reopens: string | undefined;
            if (stake.reopen) {
              const { task, step } = stake.reopen;
              const done = stepDone(missionSteps, task, step);
              if (done) {
                missionSteps[task] = (missionSteps[task] ?? []).filter((id) => id !== step);
                reopenDone(task, step);
              }
              if (cancelDelivery(task, step) || done) {
                visit[task] = false;
                reopens = stepName({ task, step });
                economy.missionReserve = missionReserve(missionSteps);
              }
            }
            const free = economy.funds - economy.ringFence - (economy.missionReserve ?? 0);
            const cash = Math.min(stake.lostCash ?? 0, Math.max(0, free));
            economy.funds -= cash;
            trust(stake.lostTrust);
            storyFlags.push(crisisFlag(crisis.id, "lost", stake.id));
            storyFlagDays[crisisFlag(crisis.id, "lost", stake.id)] = s.day;
            const costs = lossList(
              { ...stake, lostEffects: effects, lostCash: cash },
              { ceilings: before, name, money, reopens, surcharge },
            );
            record(
              stake.label,
              `${stake.label} (let go). ${stake.lost}${costs.length ? ` (${costs.join("; ")}.)` : ""}`,
              effects,
              kind,
            );
          }
          ending = pickEnding(meters, false, visit);
        }
        if (!ending)
          for (const instruction of chapterDemarches()) {
            const status = demarcheStatus(instruction, demarcheProgress, s.day, s.block);
            if (
              (status === "new" || status === "in-progress") &&
              !demarcheProgress[instruction.id]?.deliveryPending &&
              demarcheTick(s.day, s.block) >=
                demarcheTick(instruction.deadlineDay, instruction.deadlineBlock)
            ) {
              demarcheProgress[instruction.id] = {
                status: "missed",
                resolvedDay: s.day,
                resolvedBlock: s.block,
              };
              record(
                instruction.subject,
                instruction.report.failed,
                missedEffects({ confidence: -4, goodwill: -2 }, stats.deniability),
                "Missed instruction",
              );
              ending = pickEnding(meters, false, visit);
              if (ending) break;
            }
          }
        // Unaddressed episodes expire at the end of their scheduled block.
        if (!ending) {
          const scheduled = blockEvent(s);
          // Older saves may still contain a follow-up that is now a location lead.
          const event =
            scheduled &&
            !(campaign().events as StoryEvent[]).find((entry) => entry.id === scheduled.id)
              ?.location
              ? scheduled
              : undefined;
          if (event && !s.pending.some((p) => p.eventId === event.id)) {
            completedEvents.push(event.id);
            storyOutcomes[event.id] = { status: "missed" };
            if (event.onMiss?.pair && event.onMiss.pairTarget) {
              const key = pairKey(event.npc, event.onMiss.pairTarget);
              relationships[key] = clamp((relationships[key] ?? 50) + event.onMiss.pair);
            }
            record(
              event.title,
              `${event.onMiss?.text ?? `Unresolved: ${event.title}. ${event.id === "invitation" ? "Protocol records that nobody attended." : "The problem carries a cost even when ignored."}`}${stats.deniability !== 3 ? ` (Plausible Deniability: missed penalties ${(3 - stats.deniability) * 10 > 0 ? "+" : ""}${(3 - stats.deniability) * 10}%)` : ""}`,
              missedEffects(
                event.onMiss?.effects ??
                  (event.id === "invitation" ? { goodwill: -4 } : { morale: -1 }),
                stats.deniability,
              ),
            );
          }
          for (const invitation of dueInvitations(s.day, s.block, storyOutcomes)) {
            completedEvents.push(invitation.id);
            storyOutcomes[invitation.id] = { status: "missed" };
            if (invitation.contact && colleagues[invitation.contact]) {
              const contact = colleagues[invitation.contact];
              if (contact) {
                const before = contact.trust;
                const originalTrust = invitation.onMiss.contactTrust ?? 0;
                const adjustedTrust =
                  missedEffects({ goodwill: originalTrust }, stats.deniability).goodwill ?? 0;
                contact.trust = clamp(contact.trust + adjustedTrust);
                const change = contact.trust - before;
                if (change) {
                  const name =
                    campaign().characters.find((person) => person.id === invitation.contact)
                      ?.name ?? invitation.contact;
                  results.push({
                    day: s.day,
                    time: s.minute,
                    text: `${name}: trust ${change > 0 ? "+" : ""}${change} (${before} → ${contact.trust})${adjustedTrust !== originalTrust ? ` (Plausible Deniability: ${originalTrust} → ${adjustedTrust})` : ""}.`,
                  });
                }
              }
            }
            record(
              invitation.title,
              `${invitation.onMiss.text}${stats.deniability !== 3 ? ` (Plausible Deniability: missed penalties ${(3 - stats.deniability) * 10 > 0 ? "+" : ""}${(3 - stats.deniability) * 10}%)` : ""}`,
              missedEffects(invitation.onMiss.effects, stats.deniability),
              "Missed instruction",
            );
            ending = pickEnding(meters, false, visit);
            if (ending) break;
          }
          for (const e of [...emails(), ...tutorHomework]) {
            if (ending) break;
            if (neverIgnored(e)) continue;
            const cutoff = blocks()[s.block + 1]?.time ?? 24 * 60;
            if (handled[e.id] || absTime(e.day, e.time) >= absTime(s.day, cutoff)) continue;
            // The first morning is gentler: Capital's mail waits until the end of the grace block.
            if (inFirstDayGrace(e, s.day, s.block)) continue;
            handled[e.id] = "ignored";
            if (e.id.startsWith("tutor-homework-")) {
              tutorIgnored++;
              if (tutorIgnored === 3) {
                const text =
                  activeChapter().manifest.hostLanguage?.homework?.quit ?? "The tutor quits.";
                results.push({ day: s.day, time: s.minute, text });
                tutorHomework.push({
                  id: `tutor-quit-${s.turn}`,
                  day: s.day,
                  time: s.minute,
                  from:
                    activeChapter().manifest.hostLanguage?.homework?.from ?? "Your language tutor",
                  subject: "Conclusion of tuition",
                  body: text,
                  options: {},
                  ignore: { text: "", effects: {} },
                });
              }
            }
            if (!e.id.startsWith("tutor-homework-")) count("ignored_mail");
            let missed = missedEffects(e.ignore.effects, stats.deniability);
            let jammed = "";
            if (!firstIgnoreUsed && !e.id.startsWith("tutor-homework-")) {
              firstIgnoreUsed = true;
              if (firstDayGrace()) {
                missed = halveFirstPenalty(missed);
                jammed = " Capital assumes the message went astray. Once.";
              }
            }
            economy.funds += (missed.budget ?? 0) * 100;
            record(
              e.subject,
              `${e.ignore.text}${jammed}${stats.deniability !== 3 ? ` (Plausible Deniability: missed penalties ${(3 - stats.deniability) * 10 > 0 ? "+" : ""}${(3 - stats.deniability) * 10}%)` : ""}`,
              missed,
              "Missed instruction",
            );
            ending = pickEnding(meters, false, visit);
            if (ending) break;
          }
        }
        // The last day is played: the posting ends when its final block has resolved.
        const finishing = s.day >= lastDay() && s.block === 3;
        const block = s.block === 3 ? (finishing ? 3 : 0) : s.block + 1;
        const day = s.block === 3 && !finishing ? s.day + 1 : s.day;
        if (day !== s.day) {
          for (const effect of delayedRouteEffects.filter((item) => item.dueDay <= day)) {
            if (effect.flag && !storyFlags.includes(effect.flag)) storyFlags.push(effect.flag);
            for (const [who, delta] of Object.entries(effect.trust ?? {})) {
              const person = colleagues[who];
              if (person) {
                person.trust = clamp(person.trust + delta);
                if (effect.flag?.startsWith("gossip-reached-"))
                  results.push({
                    day,
                    time: blocks()[0]?.time ?? 480,
                    text: `${campaign().characters.find((c) => c.id === who)?.name ?? who} has heard what you passed on. Trust ${delta}.`,
                  });
              }
            }
          }
          delayedRouteEffects = delayedRouteEffects.filter((item) => item.dueDay > day);
          // Capital and the host change the arrangements overnight.
          const landed = applySetbacks(day, missionSteps, setbacksApplied);
          setbacksApplied = landed.applied;
          for (const task of Object.keys(landed.progress)) {
            missionSteps[task] = landed.progress[task] ?? [];
          }
          for (const target of landed.reopened) reopenDone(target.task, target.step);
          for (const { id } of landed.texts) {
            const setback = activeChapter().manifest.setbacks.find((item) => item.id === id);
            for (const target of setback?.targets ?? []) cancelDelivery(target.task, target.step);
          }
          for (const { id, text } of landed.texts) {
            const setback = activeChapter().manifest.setbacks.find((x) => x.id === id);
            const reopened = landed.reopened
              .filter((r) => setback?.targets.some((t) => t.task === r.task && t.step === r.step))
              .map((r) => {
                visit[r.task] = false;
                const step = findStep(r.task, r.step);
                return step ? stepLabel(step, r.task, setbacksApplied) : r.step;
              });
            results.push({
              day,
              time: blocks()[0]?.time ?? 480,
              text: `${text}${reopened.length ? ` Reopened: ${reopened.join("; ")}.` : ""}`,
            });
          }
          for (const coming of crisesOf())
            if (coming.day === day + 1)
              results.push({ day, time: blocks()[0]?.time ?? 480, text: coming.omen });
          economy.missionReserve = missionReserve(missionSteps);
          for (const [key, delivery] of Object.entries(routeDeliveries)) {
            if (delivery.dueDay > day) continue;
            const ref = parseStepRef(key);
            const route =
              ref && findStep(ref.task, ref.step)?.routes?.find((r) => r.id === delivery.route);
            if (ref && route) {
              completeStep(ref.task, ref.step, route.quality, day);
              results.push({
                day,
                time: blocks()[0]?.time ?? 480,
                text: `${route.label}: confirmation has arrived.`,
              });
            }
            delete routeDeliveries[key];
          }
        }
        if (!ending && day !== s.day) {
          for (const event of expiredStories(
            (campaign().events as StoryEvent[]).filter((event) =>
              relationshipGateMet(event, relationships),
            ),
            day,
            completedEvents,
            storyOutcomes,
            storyFlags,
            storyFlagDays,
          )) {
            completedEvents.push(event.id);
            storyOutcomes[event.id] = { status: "missed" };
            if (event.onMiss?.pair && event.onMiss.pairTarget) {
              const key = pairKey(event.npc, event.onMiss.pairTarget);
              relationships[key] = clamp((relationships[key] ?? 50) + event.onMiss.pair);
            }
            record(
              event.title,
              `${event.onMiss?.text ?? `The opportunity passed: ${event.title}.`}${stats.deniability !== 3 ? ` (Plausible Deniability: missed penalties ${(3 - stats.deniability) * 10 > 0 ? "+" : ""}${(3 - stats.deniability) * 10}%)` : ""}`,
              missedEffects(event.onMiss?.effects ?? {}, stats.deniability),
            );
          }
        }
        // What was said some days ago comes back, once, at the start of a day.
        if (!ending && day !== s.day) {
          const at = { day, time: blocks()[0]?.time ?? 480 };
          for (const item of dueAftermaths(
            activeChapter().aftermaths ?? [],
            storyFlags,
            storyFlagDays,
            day,
          )) {
            storyFlags.push(`${AFTERMATH_PREFIX}${item.flag}`);
            const changes = describeOutcome(item, missionSteps);
            record(
              item.source,
              changes.length ? `${item.text} (${changes.join("; ")}.)` : item.text,
              item.effects ?? {},
              "Outcome",
              at,
            );
            for (const [who, delta] of Object.entries(item.trust ?? {})) {
              const person = colleagues[who];
              if (person) person.trust = clamp(person.trust + delta);
            }
            if (item.favour) {
              const { character: who, delta } = item.favour;
              favours.owedToYou[who] = Math.max(0, (favours.owedToYou[who] ?? 0) + delta);
            }
            if (item.teaches && !knownFacts.includes(item.teaches)) knownFacts.push(item.teaches);
            if (item.groundwork) addGroundwork(storyFlags, item.groundwork);
            ending = pickEnding(meters, false, visit);
            if (ending) break;
          }
        }
        const minute = blocks()[block]?.time ?? 480;
        if (s.block === 3) {
          const recovery = overnightRecovery(stats.stamina);
          energy = clamp(energy + recovery);
          composure = clamp(composure + 15);
          if (recovery !== 25)
            results.push({
              day: s.day,
              time: s.minute,
              text: `Overnight energy recovery +${recovery} (Stamina ${recovery - 25 > 0 ? "+" : ""}${recovery - 25}).`,
            });
          for (const c of Object.values(colleagues)) c.fatigue = clamp(c.fatigue - 30);
        }
        const turn = s.turn + 1;
        if (economy.supplementDue !== null && turn >= economy.supplementDue) {
          economy.funds += supplement().amount;
          economy.supplementDue = null;
          record(
            "Capital supplement",
            `${money(supplement().amount)} arrived in the representation account.`,
            {},
          );
        }
        if (day >= lastDay() && s.day < lastDay()) {
          for (const task of Object.keys(activeChapter().manifest.missionTasks)) {
            if (visit[task] && taskQuality(stepQualities, task) === "adequate")
              record(
                activeChapter().manifest.missionTasks[task] ?? task,
                "The arrangement works, with qualifications that reach Capital before the Minister.",
                { confidence: activeChapter().manifest.adequateArrivalConfidence ?? -2 },
              );
          }
          for (const payoff of activeChapter().conversationPayoffs) {
            if (!ending && visitReady(visit) && storyFlags.includes(payoff.flag))
              record(payoff.source, payoff.text, payoff.effects);
          }
          const fuel = lateFuel();
          if (!storyFlags.includes(fuel.protectedFlag)) {
            economy.funds -= fuel.cost;
            record(
              "Fuel quay",
              `Late generator fuel costs an extra ${money(fuel.cost)} at procurement.`,
              {},
            );
          }
          const shortfall = startRingFence() - economy.ringFence;
          if (shortfall > 0) {
            economy.funds -= shortfall;
            record(
              "Visit emergency procurement",
              `Reserve shortfall ƒ${shortfall} charged to the account. Capital objects to emergency procurement.`,
              { confidence: -Math.ceil(shortfall / 500) * 5 },
            );
          }
        }
        const teamPack = s.team && !finishing ? teams.teamPack() : null;
        let team = s.team;
        const news = { lapsed: [] as string[], found: [] as Cable[] };
        const begins = { day, time: minute };
        if (team && teamPack && !ending) {
          const { lapsed, ...after } = teams.endBlock(teamPack, team, {
            day: s.day,
            block: s.block,
            home: s.location === activeChapter().manifest.officeLocation,
          });
          team = after;
          news.lapsed = lapsed;
          for (const subject of lapsed)
            record("Unanswered fax", `Nobody answered the fax “${subject}”.`, {
              confidence: teams.LAPSED_FAX,
            });
          if (day !== s.day) {
            for (const story of after.play.paper ?? [])
              if (story.c || story.o)
                record(
                  "The newspaper",
                  story.head,
                  pull({ c: story.c ?? 0, o: story.o ?? 0 }),
                  "Outcome",
                  begins,
                );
            news.found = foundOut(s.cables, day);
            for (const cable of news.found)
              record(
                "Your cable",
                `Capital has found out how it really went: “${cable.title}”.`,
                { confidence: FOUND_OUT },
                "Outcome",
                begins,
              );
          }
        }
        const outings = s.outings.map((o): Outing => {
          const over = o.day < day || (o.day === day && o.block < block) || finishing;
          if (!over || !["agreed", "offer", "asked"].includes(o.state)) return o;
          if (o.state !== "agreed") return { ...o, state: "off", news: false };
          const person = colleagues[o.guest];
          const name = firstName(o.guest);
          if (onJob(s, o.guest))
            return {
              ...o,
              state: "off",
              reply: "I was still out on the job that you gave me.",
              news: true,
            };
          if (person) person.trust = clamp(person.trust - NO_SHOW);
          results.push({
            day: s.day,
            time: s.minute,
            text: `You did not come to ${mealName(o.block)}. ${name} waited at ${venueOf(o.venue)?.name}. Trust −${NO_SHOW}.`,
          });
          const reply = activeChapter().invites?.people[o.guest]?.missed ?? "";
          return { ...o, state: "missed", reply, news: true };
        });
        // The texts of the last part of the day are answered when the next one begins.
        for (const [i, o] of outings.entries())
          if (o.state === "asked")
            outings[i] = {
              ...answered(
                o,
                answerTo(
                  {
                    ...s,
                    ...{ day, block, colleagues, metPeople, pending: [] },
                    outings: outings.filter((x) => x !== o),
                  },
                  o,
                ),
              ),
              news: true,
            };
        ending = ending ?? pickEnding(meters, finishing, visit);
        // The first result of the team is on the screen now; it counts, but it is told first.
        const shown = !ending && team?.play.now;
        if (shown && !shown.waiting)
          record(shown.title, resultLine(shown), pull(shown), "Outcome", begins);
        const texts =
          team && teamPack && !ending && activeChapter().secretary
            ? blockTexts(activeChapter().secretary!, teamPack, team, block, {
                ...news,
                cableToday: s.cables.some((cable) => cable.day === day),
              }).map((text) => ({ day, block, text }))
            : [];
        const todayPlans = { ...s.todayPlans, [s.block]: s.pending };
        if (day !== s.day) {
          for (const call of favourCalls.filter((item) => item.dueDay <= day)) {
            const id = `call-in-${call.character}`;
            const index = completedEvents.indexOf(id);
            if (index >= 0) completedEvents.splice(index, 1);
          }
        }
        const carry = s.pending
          .filter((p) => (p.remainingBlocks ?? 0) > 1)
          .map((p) => ({
            ...p,
            cashCost: 0,
            timeCost: p.demarcheId ? 0 : p.timeCost,
            remainingBlocks: (p.remainingBlocks ?? 2) - 1,
          }));
        const relationshipHistory = [...s.relationshipHistory];
        for (const [key, value] of Object.entries(relationships)) {
          const before = relationshipState(s.relationships[key] ?? 50),
            after = relationshipState(value);
          if (before === after) continue;
          relationshipHistory.push({ day: s.day, pair: key, from: before, to: after });
          const names = key
            .split(":")
            .map((id) => campaign().characters.find((c) => c.id === id)?.name ?? id);
          results.push({
            day: s.day,
            time: s.minute,
            text: `${names.join(" and ")}: ${before} has become ${after}.`,
          });
        }
        for (const [id, person] of Object.entries(colleagues)) {
          const before = relationshipState(s.colleagues[id]?.trust ?? 50),
            after = relationshipState(person.trust);
          if (before === after) continue;
          relationshipHistory.push({ day: s.day, pair: `player:${id}`, from: before, to: after });
          const name = campaign().characters.find((c) => c.id === id)?.name ?? id;
          results.push({
            day: s.day,
            time: s.minute,
            text: `Your relationship with ${name}: ${before} has become ${after}.`,
          });
        }
        const progressed = advancePersonnel(
          { ...s.personnel, drift },
          personnelCounts,
          s.day,
          s.block,
          storyFlags,
        );
        for (const line of progressed.lines)
          results.push({ day: s.day, time: s.minute, text: line });
        const character = {
          ...s.character,
          languages,
          languageProgress,
          examAttempts,
          traits: effectiveTraits(
            s.character.startingTraits ??
              s.personnel.start.traits.filter((id) => !s.personnel.earnedQuirks.includes(id)),
            progressed.state.earnedQuirks,
            progressed.state.curedTraits,
          ),
          earnedQuirks: progressed.state.earnedQuirks,
          curedTraits: progressed.state.curedTraits,
          statDrift: drift,
          reputations: progressed.state.reputations,
        };
        set({
          hangover,
          personalFunds,
          tutorFees,
          tutorHomework,
          tutorIgnored,
          firstIgnoreUsed,
          character,
          personnel: progressed.state,
          economy,
          turn,
          planError: "",
          yesterday: s.block === 3 ? todayPlans : s.yesterday,
          todayPlans: s.block === 3 ? {} : todayPlans,
          day,
          block,
          minute,
          meters,
          visit,
          missionSteps,
          demarches: demarcheProgress,
          unrequestedDemarches,
          favours,
          knownFacts,
          stepQualities,
          taskQualities: Object.fromEntries(
            Object.keys(missionSteps).map((task) => [task, taskQuality(stepQualities, task)]),
          ),
          usedRoutes,
          spentRoutes,
          routeDeliveries,
          favourCalls,
          routeHistory,
          routeChanges,
          delayedRouteEffects,
          setbacksApplied,
          score,
          energy,
          composure,
          alcohol,
          colleagues,
          relationships,
          relationshipHistory,
          discoveredTraits,
          knownRelationships,
          playerPairChanges,
          metPeople,
          handled,
          goodwillHistory: history,
          pending: ending ? [] : carry,
          report: results,
          log: [...s.log, ...results],
          completedEvents,
          storyFlags,
          storyFlagDays,
          storyOutcomes,
          team: ending && team ? { ...team, play: { ...team.play, now: null }, queue: [] } : team,
          texts: [...s.texts, ...texts],
          outings,
          ending,
          events:
            s.block === 3
              ? [
                  ...campaign().events.filter(
                    (event) =>
                      event.callInFor &&
                      favourCalls.some(
                        (call) => call.character === event.callInFor && call.dueDay <= day,
                      ),
                  ),
                  ...dailyEvents(day, s.seed, completedEvents, storyOutcomes, relationships),
                ].slice(0, blocks().length)
              : s.events,
          selectedNpc: null,
        });
      },
    }),
    {
      // The posting is no longer persisted here: src/game/saves.ts writes it, with the career, into
      // the save slots. This middleware stays for its versioned migrate/merge/partialize hooks, which
      // the slot manager runs for old saves and which define what a saved posting contains.
      name: "persona-non-grata-posting",
      storage: createJSONStorage(() => ({
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      })),
      version: 17,
      migrate: (saved) => {
        const old = saved as Partial<SavedGame>;
        const economy = {
          ...(old.economy ?? {
            ...initialEconomy(),
            funds: Math.max(
              startRingFence(),
              Math.round(
                (((old.meters as (Meters & { budget?: number }) | undefined)?.budget ?? 60) / 60) *
                  10000,
              ),
            ),
          }),
        };
        const block = old.block ?? 0;
        // A task that was confirmed has all its steps done; setbacks of past days have landed.
        const missionSteps = old.missionSteps ?? progressFromVisit(old.visit ?? {});
        economy.missionReserve = missionReserve(missionSteps);
        // Keep stable IDs and the exact obligations; only refresh the former fictional EU name in pending text.
        const pending = (old.pending ?? []).map((item) =>
          item.eventId?.startsWith("asteria-")
            ? {
                ...item,
                source: item.source
                  .replaceAll("Asterian", "Danish")
                  .replaceAll("Asteria", "Denmark"),
                text: item.text.replaceAll("Asterian", "Danish").replaceAll("Asteria", "Denmark"),
              }
            : item,
        );
        const storyOutcomes = { ...old.storyOutcomes };
        if (!storyOutcomes["supplier"] && old.completedEvents?.includes("supplier")) {
          if (old.storyFlags?.includes("supplier-check"))
            storyOutcomes["supplier"] = { status: "chosen", choice: "check" };
          else if (old.storyFlags?.includes("supplier-accepted"))
            storyOutcomes["supplier"] = { status: "chosen", choice: "accept" };
        }
        const error = validatePlan(
          pending,
          block,
          economy,
          playerCapacity(
            old.character ?? null,
            old.energy ?? 80,
            old.composure ?? 75,
            old.alcohol ?? 0,
          ).total,
        );
        return {
          ...initialState(),
          ...old,
          personnel:
            old.personnel ??
            createPersonnel(
              old.character?.traits ?? [],
              computeStats(old.character?.traits ?? [], old.character?.statDrift),
              old.character?.earnedQuirks,
              old.character?.curedTraits,
              old.character?.statDrift,
              old.character?.reputations,
            ),
          missionSteps,
          demarches: old.demarches ?? migrateDemarches(old.day ?? 1, old.block ?? 0),
          unrequestedDemarches: old.unrequestedDemarches ?? 0,
          firstIgnoreUsed: old.firstIgnoreUsed ?? true,
          favours: old.favours ?? { owedToYou: {}, youOwe: {} },
          knownFacts: old.knownFacts ?? [],
          usedRoutes: old.usedRoutes ?? {},
          spentRoutes: old.spentRoutes ?? {},
          routeDeliveries: old.routeDeliveries ?? {},
          favourCalls: old.favourCalls ?? [],
          routeHistory: old.routeHistory ?? [],
          routeChanges: old.routeChanges ?? 0,
          delayedRouteEffects: old.delayedRouteEffects ?? [],
          stepQualities:
            old.stepQualities ??
            Object.fromEntries(
              Object.entries(missionSteps).map(([task, ids]) => [
                task,
                Object.fromEntries(ids.map((id) => [id, "good"])),
              ]),
            ),
          taskQualities:
            old.taskQualities ??
            Object.fromEntries(Object.keys(missionSteps).map((task) => [task, "good"])),
          setbacksApplied: old.setbacksApplied ?? setbacksBefore(old.day ?? 1),
          chapterId: old.chapterId ?? DEFAULT_CHAPTER_ID,
          character: old.character
            ? (() => {
                const legacy = old.character as Character & { face?: number };
                const { face, ...rest } = legacy;
                return { ...rest, portrait: legacy.portrait ?? `diplomat-${(face ?? 0) + 1}` };
              })()
            : null,
          pressSeen: old.pressSeen ?? [],
          pressDay: old.pressDay ?? 0,
          pressIds: old.pressIds ?? [],
          pressCompiler: old.pressCompiler ?? "press",
          pressRead: old.pressRead ?? false,
          pressDismissedDay: old.pressDismissedDay ?? 0,
          firstHour: old.firstHour ?? { opened: [], dismissed: true },
          pressClippedDay: old.pressClippedDay ?? 0,
          hangover: old.hangover ?? false,
          economy,
          turn: old.turn ?? ((old.day ?? 1) - 1) * 4 + block,
          planError: error
            ? `Your old plan exceeded ${activeChapter().manifest.label} limits and was cleared without spending funds. Please replan this block.`
            : "",
          block,
          minute: blocks()[block]?.time ?? 480,
          pending: error ? [] : pending,
          colleagues: old.colleagues ?? initialColleagues(),
          relationships: { ...initialState().relationships, ...(old.relationships ?? {}) },
          storyOutcomes,
          storyFlagDays: old.storyFlagDays ?? {},
          events:
            old.events ??
            dailyEvents(old.day ?? 1, old.seed ?? seed, old.completedEvents ?? [], storyOutcomes),
        };
      },
      // New characters join existing saves without resetting established relationships.
      merge: (saved, current) => {
        const old = (saved ?? {}) as Partial<SavedGame>;
        // Postings saved before the mission steps: a confirmed task has all its steps done.
        const missionSteps = old.missionSteps ?? progressFromVisit(old.visit ?? {});
        const economy = old.economy
          ? {
              ...old.economy,
              missionReserve: old.economy.missionReserve ?? missionReserve(missionSteps),
            }
          : current.economy;
        return {
          ...current,
          ...old,
          personnel:
            old.personnel ??
            createPersonnel(
              old.character?.traits ?? [],
              computeStats(old.character?.traits ?? [], old.character?.statDrift),
              old.character?.earnedQuirks,
              old.character?.curedTraits,
              old.character?.statDrift,
              old.character?.reputations,
            ),
          economy,
          missionSteps,
          demarches: old.demarches ?? migrateDemarches(old.day ?? 1, old.block ?? 0),
          unrequestedDemarches: old.unrequestedDemarches ?? 0,
          firstIgnoreUsed: old.firstIgnoreUsed ?? true,
          favours: old.favours ?? { owedToYou: {}, youOwe: {} },
          knownFacts: old.knownFacts ?? [],
          usedRoutes: old.usedRoutes ?? {},
          spentRoutes: old.spentRoutes ?? {},
          routeDeliveries: old.routeDeliveries ?? {},
          favourCalls: old.favourCalls ?? [],
          routeHistory: old.routeHistory ?? [],
          routeChanges: old.routeChanges ?? 0,
          delayedRouteEffects: old.delayedRouteEffects ?? [],
          stepQualities:
            old.stepQualities ??
            Object.fromEntries(
              Object.entries(missionSteps).map(([task, ids]) => [
                task,
                Object.fromEntries(ids.map((id) => [id, "good"])),
              ]),
            ),
          taskQualities:
            old.taskQualities ??
            Object.fromEntries(Object.keys(missionSteps).map((task) => [task, "good"])),
          setbacksApplied: old.setbacksApplied ?? setbacksBefore(old.day ?? 1),
          colleagues: { ...initialColleagues(), ...(old.colleagues ?? {}) },
          relationships: { ...initialState().relationships, ...(old.relationships ?? {}) },
          storyFlagDays: old.storyFlagDays ?? {},
          arrived: old.arrived ?? !!old.character,
          team: activeChapter().dispatch ? teams.inPack(teams.teamPack(), old.team) : null,
        };
      },
      partialize: (s) =>
        Object.fromEntries(
          Object.entries(s).filter(([, value]) => typeof value !== "function"),
        ) as SavedGame,
    },
  ),
);
export function inboxFor(
  day: number,
  minute: number,
  handled: Record<string, string>,
  progress: DemarcheProgress = {},
  notices: PersonnelState["notices"] = [],
  tutorHomework: import("./rules").Email[] = [],
) {
  const cutoff = blocks().find((b) => b.time > minute)?.time ?? 24 * 60;
  const block = Math.max(
    0,
    blocks().findIndex((item) => item.time === minute),
  );
  const mail = [...emails(), ...tutorHomework]
    .filter(
      (e) =>
        absTime(e.day, e.time) < absTime(day, cutoff) &&
        !(e.issuedBlock !== undefined && e.day === day && block < e.issuedBlock),
    )
    .map((e) => ({
      ...e,
      status:
        e.id.startsWith("language-exam-result-") || e.id.startsWith("tutor-quit-")
          ? "report"
          : handled[e.id],
    }));
  const reports = Object.entries(progress).flatMap(([id, result]) => {
    const instruction = demarcheAt(id);
    if (
      !instruction ||
      result.resolvedDay === undefined ||
      (result.status !== "delivered" && result.status !== "missed")
    )
      return [];
    const quality = result.quality ?? "failed";
    return [
      {
        id: `demarche-report-${id}`,
        day: result.resolvedDay,
        time: blocks()[result.resolvedBlock ?? 0]?.time ?? 480,
        from: "Capital · Directorate of Instructions",
        subject: `Report · ${instruction.subject}`,
        body: instruction.report[quality],
        options: {} as Partial<Record<Action, import("./rules").Outcome>>,
        ignore: { text: "", effects: {} },
        status: "report",
      },
    ];
  });
  const amendments = notices.map((notice) => ({
    id: `personnel-amended-${notice.quirk}`,
    day: notice.day,
    time: blocks()[notice.block]?.time ?? 480,
    from: "Capital · Personnel Directorate",
    subject: "Personnel file amended",
    body: notice.text,
    options: {} as Partial<Record<Action, import("./rules").Outcome>>,
    ignore: { text: "", effects: {} },
    status: "report",
  }));
  return [...mail, ...reports, ...amendments].sort((a, b) => a.day - b.day || a.time - b.time);
}
