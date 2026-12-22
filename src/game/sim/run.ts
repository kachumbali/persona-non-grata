/**
 * Play one whole chapter with a bot through the real store and rules.
 * No React, no DOM, no Math.random: the same options always give the same RunResult.
 */
import { eligible } from "../character";
import { activeCrisis, ceilings, crisisOutcomes } from "../crisis";
import { activeChapterId, setActiveChapter } from "../chapters";
import {
  blocks,
  computeStats,
  isFax,
  setCapObserver,
  dailyEvents,
  emails,
  lastDay,
  missionTasks,
  setFirstDayGraceOffForTests,
  startMeters,
  visitReady,
} from "../rules";
import {
  nextStep,
  routeContext,
  routeStatus,
  stepContext,
  stepStatus,
  stepsOf,
  taskQuality,
} from "../mission";
import type { Meters } from "../rules";
import { useGame } from "../store";
import { playerTime } from "../economy";
import type { PendingDecision } from "../rules";
import { botById, type Bot, type BotId } from "./bots";
import { Player, createTracker } from "./player";
import { createRng, hashString } from "./rng";
import { buildDebrief } from "../debrief";

export const DEFAULT_CHAPTER = "port-hesperia-2006";
/** The store ships with a fixed game seed; sim seed 1 plays exactly that game. */
export const SHIPPED_GAME_SEED = 23;
export const gameSeedFor = (seed: number): number =>
  seed <= 1 ? SHIPPED_GAME_SEED : SHIPPED_GAME_SEED + (seed - 1) * 7;

export interface SimOptions {
  chapterId?: string;
  bot: BotId | Bot;
  /** The character's trait ids (validate with validBuild). */
  traits: string[];
  /** A label for the trait build, for reports. */
  build?: string;
  /** Varies the bot's decisions, and the game seed (seed 1 is the shipped game's seed). */
  seed: number;
  /** Overrides the bot's default chance of choosing a trait-gated option. */
  traitBias?: number;
  /** Measurement only: switch the gentler first day (grace and halved first penalty) off. */
  firstDayGraceOff?: boolean;
}

/** What queued decisions spend DP on, for the ignored-mail diagnostics. */
function dpByCategory(pending: PendingDecision[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of pending) {
    const category = p.emailId
      ? "mail"
      : p.eventId
        ? "call or visit"
        : p.task
          ? "mission"
          : p.id === "rest"
            ? "rest"
            : p.languageLesson || p.id.startsWith("language")
              ? "language"
              : p.kind === "social"
                ? "social"
                : p.kind === "dialogue"
                  ? "conversation"
                  : p.location
                    ? "travel"
                    : "other";
    out[category] = (out[category] ?? 0) + playerTime(p);
  }
  return out;
}

export type CeilingMeter = "confidence" | "goodwill";
export interface Ceiling {
  /** Positive changes asked for, and the part the cap of 100 removed, per goodwill meter. */
  asked: Record<CeilingMeter, number>;
  lost: Record<CeilingMeter, number>;
  /** The day (as played) on which the meter first ended a block at 95 or more; null if never. */
  firstAt95: Record<CeilingMeter, number | null>;
}

export interface IgnoredMail {
  id: string;
  day: number;
  block: number;
  /** Capital's mail, which is read on the secure fax at the embassy only. */
  fax: boolean;
  /** The bot was at the embassy when its planning ended in this block. */
  atOffice: boolean;
  /** Where the bot was when its planning ended in this block. */
  location: string;
  /** The bot ran out of DP while answering mail in this block. */
  dpShort: boolean;
  /** Free DP when the bot's planning ended in this block. */
  dpLeft: number;
  /** DP queued in this block, by what it was spent on. */
  spent: Record<string, number>;
  /** The mail was issued by an earlier decision, so the block it was time-stamped in had already passed. */
  issuedHere: boolean;
}

export interface RunResult {
  chapterId: string;
  bot: string;
  build: string;
  traits: string[];
  seed: number;
  gameSeed: number;
  ending: string | null;
  /** True when the run ended before the final day (a meter hit zero). */
  endedEarly: boolean;
  day: number;
  /** HQ goodwill (confidence) when Day 1 ended, or when the posting ended on Day 1. */
  hqEndDay1: number;
  /** Mails marked ignored over the whole run, and how many of them on Day 1. */
  ignoredMail: number;
  ignoredMailDay1: number;
  /** Each mail marked ignored, with what the bot had in the block that ended without an answer. */
  ignoredDetail: IgnoredMail[];
  /** HQ goodwill (confidence) and host goodwill: gains lost to the cap of 100, and the day each first reached 95. */
  ceiling: Ceiling;
  turns: number;
  meters: Meters;
  /** Crisis stakes let go, as "crisis:stake", and the meter ceilings their scars left. */
  crisisLost: string[];
  crisisSaved: string[];
  meterCeilings: Meters;
  lowestMeters: Meters;
  funds: number;
  lowestFunds: number;
  /** Lowest funds above the visit reserves and the mission steps' reserve. */
  lowestAvailable: number;
  missionConfirmed: string[];
  missionTotal: number;
  /** The day the mission was last completed (every task confirmed); null if it was not. */
  missionCompleteDay: number | null;
  /** Mission steps done and the total number of steps. */
  stepsDone: number;
  stepsTotal: number;
  /** Times the store refused a mission step for lack of funds. */
  missionMoneyRefusals: number;
  /**
   * Blocks in which no authored prompt (mail, episode, invitation, lead here) was waiting, the
   * definition used before the mission steps existed. `idleBlocks` also counts a mission step
   * that could be done now as something waiting.
   */
  idleBlocksPromptsOnly: number;
  idleByDayPromptsOnly: number[];
  score: number;
  /** Trait-tagged choices taken, by trait (a choice that failed or was recalled is not counted). */
  traitChoices: Record<string, number>;
  /** Trait-gated options that were on screen, by trait. */
  traitOffers: Record<string, number>;
  /** Ids of content the bot was shown: event:, topic:, email:, invitation:, press:, choice:. */
  seen: string[];
  /** Ids of choices and topics the bot actually took. */
  taken: string[];
  /** Blocks in which nothing was waiting: no prompt and no mission step that could be done now. */
  idleBlocks: number;
  /** Idle blocks by day: index 1 is Day 1 (index 0 is unused). */
  idleByDay: number[];
  /** Blocks in which the bot queued nothing at all. */
  emptyPlans: number;
  /** Days with at least one block where two or more time-bound things competed. */
  conflictDays: number;
  conflictBlocks: number;
  /** Like conflictDays, but ordinary mail arriving in the block also counts as time-bound. */
  conflictDaysWithMail: number;
  blocksPlayed: number;
  /** Refusals from the store, by message. */
  planErrors: Record<string, number>;
  /** Times advance() refused a plan (should be zero). */
  stalls: number;
  workStalled: number;
  dutiesDisplaced: number;
  routes: Record<string, number>;
  favoursOwed: number;
  quality: Record<string, "good" | "adequate">;
  routeChanges: number;
  routeLockouts: number;
  demarcheRoutes: Record<string, number>;
  demarcheQuality: Record<string, number>;
  demarcheMissed: number;
  protocolIncidents: number;
  relationshipChanges: number;
  pairsChanged: number;
  gossipLearned: number;
  gossipPassed: number;
  gossipHeld: number;
  falseGossipActed: number;
  relationshipScenesSeen: number;
  personnel: import("../personnel").PersonnelState;
  languageLevel: number;
  languageDay10: number;
  languageLessons: Record<string, number>;
  languageAttempts: number;
  mistranslations: number;
  exam: "passed" | "failed" | "not-sat";
  epithet: string;
  board: string[];
  debriefText: string;
}

/** Cash that is spoken for: the visit reserves and the mission steps still to do. */
const reserved = (e: { ringFence: number; missionReserve?: number | undefined }) =>
  e.ringFence + (e.missionReserve ?? 0);

const zeroMeters = (): Meters => ({ confidence: 100, goodwill: 100, morale: 100, sanity: 100 });

export function simulate(options: SimOptions): RunResult {
  const previousChapter = activeChapterId();
  const chapterId = options.chapterId ?? DEFAULT_CHAPTER;
  setActiveChapter(chapterId);
  setFirstDayGraceOffForTests(!!options.firstDayGraceOff);
  try {
    return play(options, chapterId);
  } finally {
    setFirstDayGraceOffForTests(false);
    setCapObserver(null);
    setActiveChapter(previousChapter);
  }
}

function play(options: SimOptions, chapterId: string): RunResult {
  const bot = typeof options.bot === "string" ? botById(options.bot) : options.bot;
  const rng = createRng(hashString(`${options.seed}|${bot.id}|${options.traits.join(",")}`));
  const tracker = createTracker();
  const player = new Player(
    rng,
    { traitBias: options.traitBias ?? bot.traitBias, overload: bot.overload, botId: bot.id },
    tracker,
  );
  const gameSeed = gameSeedFor(options.seed);
  const game = useGame.getState();
  game.reset();
  game.start({
    title: "Mx",
    name: `Bot ${bot.id}`,
    portrait: "diplomat-1",
    bio: "",
    traits: [...options.traits],
    languages: { bellaluxian: 3, english: 2, french: 2, german: 0, ombrazian: 0 },
  });
  // The seed is plain store state; changing it varies the daily episode order and the press.
  useGame.setState({ seed: gameSeed, events: dailyEvents(1, gameSeed, [], {}) });

  const days = lastDay();
  const maxTurns = days * blocks().length + 8;
  const conflictDays = new Set<number>();
  const conflictDaysWithMail = new Set<number>();
  const idleByDay: number[] = Array.from({ length: days + 1 }, () => 0);
  const idleByDayPromptsOnly: number[] = Array.from({ length: days + 1 }, () => 0);
  let conflictBlocks = 0,
    idleBlocks = 0,
    idleBlocksPromptsOnly = 0,
    missionCompleteDay: number | null = null,
    emptyPlans = 0,
    blocksPlayed = 0,
    stalls = 0;
  let routeLockouts = 0;
  let languageDay10 = 0;
  let hqEndDay1: number | null = null;
  const countIgnored = (handled: Record<string, string>) =>
    Object.values(handled).filter((v) => v === "ignored").length;
  let ignoredMailDay1: number | null = null;
  const ignoredDetail: IgnoredMail[] = [];
  let lowestFunds = useGame.getState().economy.funds;
  let lowestAvailable = lowestFunds - reserved(useGame.getState().economy);
  const ceiling: Ceiling = {
    asked: { confidence: 0, goodwill: 0 },
    lost: { confidence: 0, goodwill: 0 },
    firstAt95: { confidence: null, goodwill: null },
  };
  setCapObserver((key, asked, applied) => {
    if (key !== "confidence" && key !== "goodwill") return;
    if (asked <= 0) return;
    ceiling.asked[key] += asked;
    ceiling.lost[key] += asked - applied;
  });
  const lowestMeters = zeroMeters();
  const startedWith = startMeters();
  for (const key of Object.keys(lowestMeters) as (keyof Meters)[])
    lowestMeters[key] = startedWith[key];

  for (let turn = 0; turn < maxTurns; turn++) {
    let s = useGame.getState();
    if (s.ending) break;
    // The press review is prepared when the morning screen opens.
    if (s.block === 0) s.preparePress();
    observe();
    player.dpShort = false;
    bot.plan(player);
    s = useGame.getState();
    // Raiding the reserves can end the posting before the block does.
    if (s.ending) break;
    if (s.pending.length === 0) emptyPlans++;
    const before = s.turn;
    const dayBefore = s.day;
    const handledBefore = s.handled;
    const detailContext = {
      day: s.day,
      block: s.block,
      atOffice: s.location === player.office,
      location: s.location,
      dpShort: player.dpShort,
      dpLeft: player.freeDP(),
      spent: dpByCategory(s.pending),
    };
    useGame.getState().advance();
    s = useGame.getState();
    for (const [id, status] of Object.entries(s.handled))
      if (status === "ignored" && handledBefore[id] !== "ignored") {
        const mail = [...emails(), ...s.tutorHomework].find((e) => e.id === id);
        if (mail)
          ignoredDetail.push({
            id,
            day: detailContext.day,
            block: detailContext.block,
            fax: isFax(mail.from),
            atOffice: detailContext.atOffice,
            location: detailContext.location,
            dpShort: detailContext.dpShort,
            dpLeft: detailContext.dpLeft,
            spent: detailContext.spent,
            issuedHere: mail.issuedBlock === detailContext.block,
          });
      }
    player.dpShort = false;
    if (hqEndDay1 === null && (s.day > 1 || s.ending)) {
      hqEndDay1 = s.meters.confidence;
      ignoredMailDay1 = countIgnored(s.handled);
    }
    if (dayBefore <= 10) languageDay10 = s.character?.languages?.["ombrazian"] ?? 0;
    if (visitReady(s.visit)) missionCompleteDay = missionCompleteDay ?? dayBefore;
    else missionCompleteDay = null;
    if (s.turn === before && !s.ending) {
      stalls++;
      tracker.planErrors[`advance refused: ${s.planError}`] =
        (tracker.planErrors[`advance refused: ${s.planError}`] ?? 0) + 1;
      for (const p of [...s.pending]) useGame.getState().removeDecision(p.id);
      useGame.getState().advance();
      if (useGame.getState().turn === before && !useGame.getState().ending)
        throw new Error(
          `Turn did not advance (${bot.id}, ${options.traits.join("+")}, seed ${options.seed}, day ${s.day} block ${s.block}): ${useGame.getState().planError}`,
        );
    }
    blocksPlayed++;
    s = useGame.getState();
    for (const key of ["confidence", "goodwill"] as const)
      if (ceiling.firstAt95[key] === null && s.meters[key] >= 95)
        ceiling.firstAt95[key] = dayBefore;
    lowestFunds = Math.min(lowestFunds, s.economy.funds);
    lowestAvailable = Math.min(lowestAvailable, s.economy.funds - reserved(s.economy));
    for (const key of Object.keys(lowestMeters) as (keyof Meters)[])
      lowestMeters[key] = Math.min(lowestMeters[key], s.meters[key]);
  }

  /** What the screens would put in front of a person at the start of the block. */
  function observe() {
    const s = useGame.getState();
    for (const task of Object.keys(missionTasks())) {
      const step = nextStep(s.missionSteps, task);
      if (
        step?.routes &&
        !s.routeDeliveries[`${task}.${step.id}`] &&
        stepStatus(stepContext(s), task, step.id).state === "available" &&
        !step.routes.some(
          (route) => routeStatus(route, routeContext(s, task, step.id)).state === "available",
        )
      )
        routeLockouts++;
    }
    const start = blocks()[s.block]?.time ?? 0;
    const end = blocks()[s.block + 1]?.time ?? 24 * 60;
    const arrives = (e: { day: number; time: number }) =>
      e.day === s.day && e.time >= start && e.time < end;
    const due = player.invitationsDue();
    const openDemarches = player.openDemarches();
    const event = player.currentEvent();
    if (event) {
      // The call or fax pops up by itself, so every bot sees it and its eligible choices.
      player.see(`event:${event.id}`);
      for (const c of event.choices)
        if (
          eligible(
            c,
            player.traits,
            computeStats(player.traits, player.s.character?.statDrift),
            player.s.personnel.reputations,
          )
        )
          player.see(`choice:event:${event.id}:${c.id}`);
    }
    const mail = emails().filter((e) => !e.demarcheId && arrives(e) && !s.handled[e.id]);
    const missionMail = mail.filter((e) => Object.values(e.options).some((o) => o?.confirmsStep));
    const expiring = player.leads().filter((lead) => lead.expiresDay === s.day);
    // A newly opened mission step competes with an active instruction even when its related mail
    // arrived earlier. Avoid counting the same mission work twice when that mail arrives now.
    const missionOpening =
      openDemarches.length &&
      !missionMail.length &&
      Object.keys(missionTasks()).some((task) => {
        const step = nextStep(s.missionSteps, task);
        return (
          step?.earliestDay === s.day &&
          stepStatus(stepContext(s), task, step.id).state === "available"
        );
      });
    const competing =
      due.length +
      (event ? 1 : 0) +
      missionMail.length +
      expiring.length +
      openDemarches.length +
      Number(Boolean(missionOpening));
    if (competing - missionMail.length + mail.length >= 2) conflictDaysWithMail.add(s.day);
    if (competing >= 2) {
      conflictDays.add(s.day);
      conflictBlocks++;
    }
    const answerable = player.openMail().filter(arrives);
    if (
      !due.length &&
      !event &&
      !activeCrisis(s) &&
      !answerable.length &&
      !player.leadsHere().length &&
      !openDemarches.length
    ) {
      idleBlocksPromptsOnly++;
      idleByDayPromptsOnly[s.day] = (idleByDayPromptsOnly[s.day] ?? 0) + 1;
      const stepWaiting = Object.keys(missionTasks()).some((task) => {
        const step = nextStep(s.missionSteps, task);
        return !!step && stepStatus(stepContext(s), task, step.id).state === "available";
      });
      if (!stepWaiting) {
        idleBlocks++;
        idleByDay[s.day] = (idleByDay[s.day] ?? 0) + 1;
      }
    }
  }

  const s = useGame.getState();
  const debrief = buildDebrief(s);
  const traitChoices: Record<string, number> = {};
  for (const flag of s.storyFlags) {
    const m = /^trait:([^:]+):/.exec(flag);
    if (m) traitChoices[m[1]!] = (traitChoices[m[1]!] ?? 0) + 1;
  }
  return {
    chapterId,
    bot: bot.id,
    build: options.build ?? options.traits.join("+"),
    traits: [...options.traits],
    seed: options.seed,
    gameSeed,
    ending: s.ending,
    endedEarly: blocksPlayed < days * blocks().length,
    day: s.day,
    hqEndDay1: hqEndDay1 ?? s.meters.confidence,
    ignoredMail: countIgnored(s.handled),
    ignoredMailDay1: ignoredMailDay1 ?? countIgnored(s.handled),
    ignoredDetail,
    ceiling,
    turns: s.turn,
    meters: { ...s.meters },
    crisisLost: crisisOutcomes(s.storyFlags).flatMap((o) =>
      o.lost.map((x) => `${o.crisis.id}:${x.id}`),
    ),
    crisisSaved: crisisOutcomes(s.storyFlags).flatMap((o) =>
      o.saved.map((x) => `${o.crisis.id}:${x.id}`),
    ),
    meterCeilings: ceilings(s.storyFlags),
    lowestMeters,
    funds: s.economy.funds,
    lowestFunds,
    lowestAvailable,
    missionConfirmed: Object.entries(s.visit)
      .filter(([, done]) => done)
      .map(([task]) => task),
    missionTotal: Object.keys(missionTasks()).length,
    missionCompleteDay,
    stepsDone: Object.values(s.missionSteps).reduce((n, ids) => n + ids.length, 0),
    stepsTotal: Object.keys(missionTasks()).reduce((n, t) => n + stepsOf(t).length, 0),
    missionMoneyRefusals: Object.entries(tracker.planErrors)
      .filter(([text]) => text.includes("mission step"))
      .reduce((n, [, count]) => n + count, 0),
    idleBlocksPromptsOnly,
    idleByDayPromptsOnly,
    score: s.score,
    traitChoices,
    traitOffers: { ...tracker.traitOffers },
    seen: [...tracker.seen].sort(),
    taken: [...tracker.taken].sort(),
    idleBlocks,
    idleByDay,
    emptyPlans,
    conflictDays: conflictDays.size,
    conflictBlocks,
    conflictDaysWithMail: conflictDaysWithMail.size,
    blocksPlayed,
    planErrors: { ...tracker.planErrors },
    stalls,
    workStalled: s.log.filter((l) => l.text.includes("work stalled")).length,
    dutiesDisplaced: s.log.filter((l) => l.text.includes("routine duties displaced")).length,
    routes: s.routeHistory.reduce<Record<string, number>>((counts, route) => {
      counts[route.kind] = (counts[route.kind] ?? 0) + 1;
      return counts;
    }, {}),
    favoursOwed: Object.values(s.favours.youOwe).reduce((a, b) => a + b, 0),
    quality: Object.fromEntries(
      Object.keys(missionTasks())
        .filter((task) => s.visit[task])
        .map((task) => [task, taskQuality(s.stepQualities, task)]),
    ),
    routeChanges: s.routeChanges,
    routeLockouts,
    relationshipChanges: s.relationshipHistory.length,
    pairsChanged: s.playerPairChanges.length,
    gossipLearned: s.knownFacts.filter((f) => f.startsWith("gossip:")).length,
    gossipPassed: s.storyFlags.filter((f) => /^gossip:[^:]+:pass$/.test(f)).length,
    gossipHeld: s.knownFacts.filter(
      (f) =>
        f.startsWith("gossip:") &&
        !s.storyFlags.includes(`${f}:pass`) &&
        !s.storyFlags.includes(`${f}:deny`),
    ).length,
    falseGossipActed: s.storyFlags.filter((f) => f.startsWith("gossip:false:")).length,
    relationshipScenesSeen: [...tracker.seen].filter((id) => id.startsWith("event:web-")).length,
    personnel: structuredClone(s.personnel),
    languageLevel: s.character?.languages?.["ombrazian"] ?? 0,
    languageDay10,
    languageLessons: Object.fromEntries(
      Object.entries(s.personnel.counters).filter(([key]) => key.startsWith("language_lesson_")),
    ),
    languageAttempts: s.personnel.counters["language_attempt"] ?? 0,
    mistranslations: s.personnel.counters["language_error"] ?? 0,
    exam: s.storyFlags.includes("language-exam:pass")
      ? "passed"
      : s.storyFlags.includes("language-exam:fail")
        ? "failed"
        : "not-sat",
    epithet: debrief.epithet,
    board: debrief.board.map((member) => member.id),
    debriefText: debrief.text,
    demarcheRoutes: Object.values(s.demarches).reduce<Record<string, number>>((counts, item) => {
      if (item.status === "delivered" && item.route)
        counts[item.route] = (counts[item.route] ?? 0) + 1;
      return counts;
    }, {}),
    demarcheQuality: Object.values(s.demarches).reduce<Record<string, number>>((counts, item) => {
      if (item.status === "delivered" && item.quality)
        counts[item.quality] = (counts[item.quality] ?? 0) + 1;
      return counts;
    }, {}),
    demarcheMissed: Object.values(s.demarches).filter((item) => item.status === "missed").length,
    protocolIncidents: Object.values(s.demarches).filter((item) => item.incident).length,
  };
}

export interface MatrixOptions {
  chapterId?: string;
  bots: (BotId | Bot)[];
  builds: { id: string; traits: string[] }[];
  /** Seeds 1..seeds. */
  seeds: number;
  traitBias?: number;
  onRun?: (result: RunResult) => void;
}

/** Every bot x build x seed, in a fixed order. */
export function runMatrix(options: MatrixOptions): RunResult[] {
  const results: RunResult[] = [];
  for (const bot of options.bots)
    for (const build of options.builds)
      for (let seed = 1; seed <= options.seeds; seed++) {
        const result = simulate({
          ...(options.chapterId ? { chapterId: options.chapterId } : {}),
          bot,
          traits: build.traits,
          build: build.id,
          seed,
          ...(options.traitBias !== undefined ? { traitBias: options.traitBias } : {}),
        });
        results.push(result);
        options.onRun?.(result);
      }
  return results;
}
