import type { ChoiceGate } from "./character";
import { activeChapter } from "./chapters";
import type { StepRef } from "./chapters/types";
import {
  nextStep,
  routeContext,
  routeStatus,
  stepContext,
  stepStatus,
  type MissionProgress,
  type RoutePosting,
} from "./mission";
import { relationshipState } from "./relationships";

export interface TalkChoice extends ChoiceGate {
  label: string;
  /** DP for a practical commitment; ordinary conversation defaults to free. */
  dp?: 0 | 1;
  next?: string;
  result?: string;
  trust?: number;
  pair?: number;
  pairTarget?: string;
  score?: number;
  flag?: string;
  formal?: boolean;
  favour?: { character: string; delta: number };
  teaches?: string;
  /** Prepares a mission step: 1 DP less when the player does it in person. */
  groundwork?: StepRef;
  counts?: string[];
  statDrift?: { stat: import("./rules").StatKey; delta: number };
  effects?: Record<string, number>;
}
export interface TalkNode {
  text: string;
  choices: TalkChoice[];
}
export interface Topic {
  id: string;
  /** Display-only narrative framing before the character speaks. */
  context?: string;
  start: string;
  nodes: Record<string, TalkNode>;
}

/** Topics a character can raise; empty when none are authored. */
export function topicsFor(npcId: string): Topic[] {
  return activeChapter().dialogues[npcId] ?? [];
}

/**
 * Each character raises a different topic as blocks pass. A finished topic is never repeated: when
 * none is left, the character has only small talk.
 */
export function pickTopic(
  npcId: string,
  day: number,
  block: number,
  done: string[] = [],
): Topic | undefined {
  const fresh = topicsFor(npcId).filter((t) => !done.includes(`${npcId}:${t.id}`));
  if (!fresh.length) return undefined;
  const seed = [...npcId].reduce((n, c) => n + c.charCodeAt(0), 0) + day * 4 + block;
  return fresh[seed % fresh.length];
}

/** Topics already settled, or being settled in this block's plan, as `npc:topic`. */
export const doneTopics = (s: {
  storyFlags: string[];
  pending: { dialogueTopic?: string | undefined }[];
}): string[] => [
  ...s.storyFlags
    .filter((flag) => flag.startsWith("dialogue:"))
    .map((flag) => flag.slice("dialogue:".length)),
  ...s.pending.flatMap((p) => (p.dialogueTopic ? [p.dialogueTopic] : [])),
];

/** The small talk of a character with no new topic, warm or cool by trust. */
export function idleLine(npcId: string, trust: number): string | undefined {
  const lines = activeChapter().idle?.[npcId];
  return lines ? (trust >= 50 ? lines.warm : lines.cool) : undefined;
}

export type PointerState = RoutePosting & {
  missionSteps: MissionProgress;
  setbacksApplied: string[];
};

/** One true thing this person can do for the mission right now, or nothing. */
export function missionPointer(npcId: string, s: PointerState): string | undefined {
  const { campaign, manifest } = activeChapter();
  const person = campaign.characters.find((c) => c.id === npcId);
  if (!person) return undefined;
  const open = Object.keys(manifest.missionTasks).flatMap((task) => {
    const step = nextStep(s.missionSteps, task);
    return step && stepStatus(stepContext(s), task, step.id).state === "available"
      ? [{ task, step }]
      : [];
  });
  for (const { task, step } of open)
    for (const route of step.routes ?? []) {
      const needs = route.requires;
      const involved = [
        needs?.trust?.character,
        needs?.trustOrFavour?.character,
        needs?.favour,
        route.kind === "money" ? route.consequences?.oweFavour : undefined,
      ].includes(npcId);
      if (involved && routeStatus(route, routeContext(s, task, step.id)).state === "available")
        return `For ${step.short}: “${route.label}” is open in the planning desk at the embassy.`;
    }
  const gate = open.find(({ step }) => step.gatekeeper === npcId);
  if (gate) return `${gate.step.label} is waiting. It passes through this office.`;
  if (person.location === manifest.officeLocation) {
    const job = open.find(
      ({ task, step }) => !step.routes && person.skills.includes(step.skill ?? task),
    );
    if (job) return `Has the skill to take on ${job.step.short} from the planning desk.`;
  }
  return undefined;
}

/** Follow-up questions and casual replies are free; only authored commitments spend DP. */
export function conversationDp(choice: TalkChoice): 0 | 1 {
  return choice.next ? 0 : (choice.dp ?? 0);
}

/** Trust colours how they greet you. */
export function moodOpener(trust: number, traits: string[] = []): string {
  const state = relationshipState(trust);
  if (state === "feud" || state === "rival") return "(Sighs.) ";
  if (state === "wary") return "(Checks the minutes.) ";
  if (state === "ally" || state === "friendly") return "Ah, good — you. ";
  if (traits.includes("template")) return "There is a form for this. ";
  if (traits.includes("gossip")) return "Between ourselves, of course. ";
  return "";
}

/** Split authored effects into meter changes, energy and spending. */
export function splitEffects(e: Record<string, number> = {}) {
  const { energy, money, ...meters } = e;
  return { meters, energy: energy ?? 0, cash: money ? -money : 0 };
}
