/**
 * Groundwork: a conversation can prepare a mission step, so that the player needs 1 DP less (never
 * below 1) to do it in person. Stored as story flags, so old saves load unchanged.
 */
import type { StepRef } from "./chapters/types";

export const GROUNDWORK_PREFIX = "groundwork:";
export const GROUNDWORK_BY_PREFIX = "groundwork-by:";

export const groundworkFlag = ({ task, step }: StepRef): string =>
  `${GROUNDWORK_PREFIX}${task}.${step}`;

export const hasGroundwork = (flags: string[], task: string, step: string): boolean =>
  flags.includes(groundworkFlag({ task, step }));

/** What the step costs the player in person, given its ordinary cost. */
export const groundworkDp = (dp: number, flags: string[], task: string, step: string): number =>
  hasGroundwork(flags, task, step) ? Math.max(1, dp - 1) : dp;

/** The character who did the groundwork, when one is on record. */
export function groundworkBy(flags: string[], task: string, step: string): string | undefined {
  const prefix = `${GROUNDWORK_BY_PREFIX}${task}.${step}:`;
  return flags.find((flag) => flag.startsWith(prefix))?.slice(prefix.length);
}

/** Record groundwork on a flag list (changes the list). It does not stack. */
export function addGroundwork(flags: string[], ref: StepRef, by?: string): void {
  if (hasGroundwork(flags, ref.task, ref.step)) return;
  flags.push(groundworkFlag(ref));
  if (by) flags.push(`${GROUNDWORK_BY_PREFIX}${ref.task}.${ref.step}:${by}`);
}

/** The step is done: its groundwork is spent (changes the list). */
export function spendGroundwork(flags: string[], task: string, step: string): void {
  const flag = groundworkFlag({ task, step });
  const by = `${GROUNDWORK_BY_PREFIX}${task}.${step}:`;
  for (let i = flags.length - 1; i >= 0; i--)
    if (flags[i] === flag || flags[i]?.startsWith(by)) flags.splice(i, 1);
}
