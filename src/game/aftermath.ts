/**
 * What a conversation leaves behind: aftermaths that arrive a few days later, and the plain
 * "What this changes" lines shown after a reply.
 */
import { activeChapter } from "./chapters";
import type { StepRef } from "./chapters/types";
import type { TalkChoice } from "./dialogues";
import { firstName } from "./economy";
import { findStep, stepDone, type MissionProgress } from "./mission";
import { trustModifier } from "./relationships";
import type { Effects } from "./rules";

export interface Aftermath {
  /** The story flag a choice set. */
  flag: string;
  /** Days after the flag was set before this arrives (at the start of a day). */
  days: number;
  source: string;
  text: string;
  effects?: Effects;
  /** Trust change by character id. */
  trust?: Record<string, number>;
  favour?: { character: string; delta: number };
  teaches?: string;
  groundwork?: StepRef;
}

export const AFTERMATH_PREFIX = "aftermath:";

/** Aftermaths that are due at the start of `day` and have not yet arrived. */
export function dueAftermaths(
  list: Aftermath[],
  flags: string[],
  flagDays: Record<string, number>,
  day: number,
): Aftermath[] {
  return list.filter((item) => {
    const set = flagDays[item.flag];
    return (
      set !== undefined &&
      day - set >= item.days &&
      flags.includes(item.flag) &&
      !flags.includes(`${AFTERMATH_PREFIX}${item.flag}`)
    );
  });
}

const METER_NAMES = {
  confidence: "HQ goodwill",
  goodwill: "Host goodwill",
  morale: "Morale",
  sanity: "Sanity",
  energy: "Energy",
} as const;

const FACTS: Record<string, string> = {
  "bako-objection": "what Bako objects to (a new route to the host agreement)",
  "port-control": "who controls the port inspections (a new route for the motorcade)",
  "collection-point": "which collection point is blocked (useful for the port note)",
};

const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);

/** "clearance.landing-form" -> "Landing form". */
export function stepName({ task, step }: StepRef): string {
  const short = findStep(task, step)?.short.replace(/^the /, "") ?? step;
  return short.charAt(0).toUpperCase() + short.slice(1);
}

export interface ConsequenceContext {
  traits?: string[];
  progress?: MissionProgress;
}

interface Outcome {
  effects?: Record<string, number> | undefined;
  trust?: Record<string, number> | undefined;
  favour?: { character: string; delta: number } | undefined;
  teaches?: string | undefined;
  groundwork?: StepRef | undefined;
}

/** Plain lines for a set of changes, in a fixed order. */
export function describeOutcome(outcome: Outcome, progress: MissionProgress = {}): string[] {
  const lines: string[] = [];
  for (const [id, delta] of Object.entries(outcome.trust ?? {}))
    if (delta)
      lines.push(`${firstName(id)} trusts you ${delta > 0 ? "more" : "less"} (${signed(delta)})`);
  for (const [key, name] of Object.entries(METER_NAMES)) {
    const delta = outcome.effects?.[key];
    if (delta) lines.push(`${name} ${signed(delta)}`);
  }
  const money = outcome.effects?.["money"];
  if (money) lines.push(money < 0 ? `Costs ƒ${-money}` : `Brings in ƒ${money}`);
  if (outcome.groundwork) {
    const { task, step } = outcome.groundwork;
    lines.push(
      stepDone(progress, task, step)
        ? `${stepName(outcome.groundwork)}: already done. This helps only if it is reopened`
        : `${stepName(outcome.groundwork)}: 1 DP less when you do it yourself`,
    );
  }
  if (outcome.favour && outcome.favour.delta > 0)
    lines.push(`${firstName(outcome.favour.character)} owes you a favour`);
  if (outcome.teaches)
    lines.push(`You learn ${FACTS[outcome.teaches] ?? "something that may be useful"}`);
  return lines;
}

/** True when something later in the chapter reads this flag. */
export function isRemembered(flag: string): boolean {
  const chapter = activeChapter();
  return (
    (chapter.aftermaths ?? []).some((item) => item.flag === flag) ||
    chapter.campaign.events.some((event) => event.requiresFlag === flag) ||
    chapter.conversationPayoffs.some((payoff) => payoff.flag === flag)
  );
}

/**
 * The "What this changes" lines for a reply. It says that someone will remember, never what
 * they will do about it.
 */
export function describeConsequences(
  choice: TalkChoice,
  npcId: string,
  context: ConsequenceContext = {},
): string[] {
  const person = activeChapter().campaign.characters.find((c) => c.id === npcId);
  const trust =
    person && choice.trust ? trustModifier(person, choice.trust, context.traits ?? []) : 0;
  const lines = describeOutcome(
    {
      effects: choice.effects,
      trust: { [npcId]: trust },
      favour: choice.favour,
      teaches: choice.teaches,
      groundwork: choice.groundwork,
    },
    context.progress,
  );
  if (choice.pair && choice.pairTarget)
    lines.push(
      `${firstName(npcId)} and ${firstName(choice.pairTarget)} get on ${choice.pair > 0 ? "better" : "worse"}`,
    );
  if (choice.flag && isRemembered(choice.flag))
    lines.push(`${firstName(npcId)} will remember this`);
  return lines;
}
