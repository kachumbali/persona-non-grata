/** Preparing the Minister's visit: who can do a step, and the decision that plans it. Pure. */
import { activeChapter } from "./chapters";
import type { MissionRoute, MissionStep } from "./chapters/types";
import { groundworkDp } from "./groundwork";
import { stepLabel } from "./mission";
import { campaign, delegationSucceeds, type PendingDecision } from "./rules";
import { foresee, type GameState } from "./store";

const EVENING = 3;
export const EXPRESS_FEE = 250;
export const DRIVER_FEE = 150;
const MIN_TRUST = 25;
const TIRED = 80;

export interface Helper {
  id: string;
  name: string;
  /** Knows this kind of work. */
  skilled: boolean;
  /** Why this person cannot do it; undefined if they can. */
  problem?: string | undefined;
  /** They can, but their routine work stays undone. */
  overload: boolean;
}

export interface StepWork {
  task: string;
  step: MissionStep;
  /** `self`, or the colleague. */
  worker: string;
  partner?: string | undefined;
  route?: MissionRoute | undefined;
  interpreter?: string | undefined;
  /** Pay for faster paperwork. */
  express?: boolean;
  overload?: boolean;
}

/** What the player spends on it in person, before other help. */
export const ownTime = (
  g: Pick<GameState, "storyFlags">,
  { task, step, route, express }: Pick<StepWork, "task" | "step" | "route" | "express">,
): number => {
  const dp = route?.dp ?? step.dp ?? 2;
  return groundworkDp(!route && express ? Math.max(1, dp - 1) : dp, g.storyFlags, task, step.id);
};

export function stepWork(g: GameState, work: StepWork): PendingDecision {
  const { task, step, worker, partner, route, interpreter, express } = work;
  const self = worker === "self";
  const name = self ? "You" : (campaign().characters.find((c) => c.id === worker)?.name ?? worker);
  const label = stepLabel(step, task, g.setbacksApplied);
  const fast = self && !route && !!express;
  return {
    id: self ? "player-work" : `work-${worker}`,
    kind: "work",
    playerSlot: self,
    worker: self ? undefined : worker,
    partner: self ? undefined : partner || undefined,
    task,
    step: step.id,
    route: route?.id,
    languageGate: route?.requiresLanguage,
    interpreter: route?.requiresLanguage ? interpreter || undefined : undefined,
    source: `${name} · ${label}`,
    text: `${name} secured written confirmation: ${label}.`,
    effects: { confidence: 3 },
    // The step's own cost is added by the store and drawn from the mission reserve.
    cashCost: fast ? EXPRESS_FEE : 0,
    service: fast ? "express" : undefined,
    timeCost: self ? ownTime(g, work) : 0,
    overload: work.overload,
    score: 2,
    trust: 1,
  };
}

/** Everybody at the embassy, and for each the reason why not. */
export function helpersFor(
  g: GameState,
  task: string,
  step: MissionStep,
  partner?: string,
): Helper[] {
  const skill = step.skill ?? task;
  return campaign()
    .characters.filter((c) => c.location === activeChapter().manifest.officeLocation)
    .map((c): Helper => {
      const skilled = c.skills.includes(skill);
      const base = { id: c.id, name: c.name, skilled, overload: false };
      const state = g.colleagues[c.id];
      if (step.routes) return { ...base, problem: "Only you can do this" };
      if (g.block === EVENING) return { ...base, problem: "Off duty" };
      if ((state?.trust ?? 0) < MIN_TRUST) return { ...base, problem: "Does not trust you enough" };
      if ((state?.fatigue ?? 0) >= TIRED) return { ...base, problem: "Too tired" };
      const mate = partner === c.id ? undefined : partner;
      if (!delegationSucceeds(c.id, task, g.colleagues, g.relationships, mate, g.block, skill))
        return { ...base, problem: skilled ? "They do not get on" : "Does not know this work" };
      const { ask, error } = foresee(g, stepWork(g, { task, step, worker: c.id, partner: mate }));
      if (error) return { ...base, problem: error };
      return { ...base, overload: ask };
    });
}

/** The usual appointment at the place where the player is. */
export function appointment(g: GameState, driver = false): PendingDecision {
  const place = campaign().locations.find((l) => l.id === g.location)!;
  const golf = place.id === "golf";
  const fast = driver && !golf;
  return {
    id: "player-work",
    kind: "work",
    playerSlot: true,
    source: place.name,
    text: `${place.work}: useful contacts and commitments secured.`,
    effects: place.effects,
    cashCost: place.cost + (fast ? DRIVER_FEE : 0),
    timeCost: fast ? 1 : 2,
    remainingBlocks: golf ? 2 : undefined,
    location: place.id,
    service: fast ? "driver" : undefined,
    score: 3,
  };
}
