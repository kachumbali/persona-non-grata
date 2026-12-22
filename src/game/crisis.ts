/**
 * Crises: scheduled blocks in which the player cannot save everything. Pure rules over the active
 * chapter's `crises`; the store applies them. What happened is recorded only in storyFlags
 * (`crisis:<id>:saved:<stake>` / `crisis:<id>:lost:<stake>`), so everything else is derived.
 */
import { activeChapter } from "./chapters";
import type { Crisis, CrisisStake, MeterEffects } from "./chapters/types";
import type { MeterKey, Meters } from "./rules";

export type { Crisis, CrisisStake };

export const BASE_RESCUE_DP = 2;
export const MAX_RESCUE_DP = 4;
export const METER_LABELS: Record<MeterKey, string> = {
  confidence: "HQ",
  goodwill: "Host",
  morale: "Morale",
  sanity: "Sanity",
};
const METER_KEYS = Object.keys(METER_LABELS) as MeterKey[];

export const crisesOf = (): Crisis[] => activeChapter().crises ?? [];
export const crisisById = (id: string, crises = crisesOf()) => crises.find((c) => c.id === id);
export const crisisOn = (day: number, block: number, crises = crisesOf()) =>
  crises.find((c) => c.day === day && c.block === block);

export const crisisFlag = (crisis: string, result: "saved" | "lost", stake: string) =>
  `crisis:${crisis}:${result}:${stake}`;

export interface CrisisOutcome {
  crisis: Crisis;
  saved: CrisisStake[];
  lost: CrisisStake[];
}
/** What happened in a crisis, or undefined if it has not been resolved in this posting. */
export function crisisOutcome(crisis: Crisis, flags: string[]): CrisisOutcome | undefined {
  const pick = (result: "saved" | "lost") =>
    crisis.stakes.filter((s) => flags.includes(crisisFlag(crisis.id, result, s.id)));
  const saved = pick("saved");
  const lost = pick("lost");
  return saved.length || lost.length ? { crisis, saved, lost } : undefined;
}
/** The resolved crises, in the order they happen. */
export function crisisOutcomes(flags: string[], crises = crisesOf()): CrisisOutcome[] {
  return [...crises]
    .sort((a, b) => a.day - b.day || a.block - b.block)
    .flatMap((c) => crisisOutcome(c, flags) ?? []);
}
/** The crisis of this block, unless it has already been resolved. */
export function activeCrisis(
  s: { day: number; block: number; storyFlags: string[] },
  crises = crisesOf(),
): Crisis | undefined {
  const crisis = crisisOn(s.day, s.block, crises);
  return crisis && !crisisOutcome(crisis, s.storyFlags) ? crisis : undefined;
}

/** The block's story event: a crisis takes its place, and the event stays unplayed. */
export function blockEvent<T>(s: { day: number; block: number; events: T[] }): T | undefined {
  return crisisOn(s.day, s.block) ? undefined : s.events[s.block];
}

/** Favours owed to the player that the plan has not promised to anything yet. */
export function spareFavours(
  owed: Record<string, number>,
  promised: (string | undefined)[],
): Record<string, number> {
  const out = { ...owed };
  for (const who of promised) if (who) out[who] = (out[who] ?? 0) - 1;
  return out;
}

/** Staff stakes abandoned in crises before this one. */
export function abandonedBefore(crisis: Crisis, flags: string[], crises = crisesOf()) {
  return crisisOutcomes(flags, crises)
    .filter(
      (o) =>
        o.crisis.day < crisis.day || (o.crisis.day === crisis.day && o.crisis.block < crisis.block),
    )
    .flatMap((o) => o.lost.filter((s) => s.staff));
}
/** DP for one rescue: 2, plus 1 for every staff stake abandoned earlier, at most 4. */
export function rescueCost(crisis: Crisis, flags: string[], crises = crisesOf()): number {
  return Math.min(MAX_RESCUE_DP, BASE_RESCUE_DP + abandonedBefore(crisis, flags, crises).length);
}
/** DP the choice costs: a favour pays for one rescue. */
export function choiceDp(
  crisis: Crisis,
  choice: { saved: string[]; favour?: string | undefined },
  flags: string[],
  crises = crisesOf(),
): number {
  return rescueCost(crisis, flags, crises) * (choice.saved.length - (choice.favour ? 1 : 0));
}

/**
 * Why the choice is not allowed, or null. `owed` is the favours owed to the player that are not
 * already promised elsewhere. DP is checked with the rest of the plan.
 */
export function choiceError(
  crisis: Crisis,
  choice: { saved: string[]; favour?: string | undefined },
  owed: Record<string, number>,
): string | null {
  const ids = crisis.stakes.map((s) => s.id);
  if (choice.saved.some((id) => !ids.includes(id))) return "That is not at stake here.";
  if (new Set(choice.saved).size !== choice.saved.length) return "That is already being saved.";
  if (choice.saved.length === 0) return "Choose something to save.";
  if (choice.saved.length >= crisis.stakes.length) return "You cannot save everything.";
  if (choice.favour !== undefined) {
    const stake = crisis.stakes.find((s) => s.id === choice.favour);
    if (!stake?.favourFrom || !choice.saved.includes(stake.id))
      return "No favour can save that one.";
    if ((owed[stake.favourFrom] ?? 0) < 1) return "Nobody owes you that favour.";
  }
  return null;
}

/** The ceiling of each meter: 100 minus the scars of every stake let go. */
export function ceilings(flags: string[], crises = crisesOf()): Meters {
  const out: Meters = { confidence: 100, goodwill: 100, morale: 100, sanity: 100 };
  for (const { lost } of crisisOutcomes(flags, crises))
    for (const stake of lost)
      for (const key of METER_KEYS) out[key] = Math.max(0, out[key] - (stake.scar?.[key] ?? 0));
  return out;
}
/** What the chapter's promotion asks of each meter, and where the meter stands. */
export function promotionNeeds(
  meters: Meters,
  rules = activeChapter().manifest.endingRules,
): { label: string; need: number; now: number }[] {
  const least = rules.find((r) => r.ending === "promoted")?.meterAtLeast ?? {};
  return METER_KEYS.filter((k) => least[k] !== undefined).map((k) => ({
    label: METER_LABELS[k],
    need: least[k]!,
    now: meters[k],
  }));
}
export const promotionText = (meters: Meters): string =>
  promotionNeeds(meters)
    .map((n) => `${n.label} ${n.need} (now ${n.now})`)
    .join(" · ");
/** The titles of the crises that lowered a meter's ceiling. */
export function scarredBy(meter: MeterKey, flags: string[], crises = crisesOf()): string[] {
  return crisisOutcomes(flags, crises)
    .filter((o) => o.lost.some((s) => s.scar?.[meter]))
    .map((o) => o.crisis.title);
}

const signed = (n: number) => `${n > 0 ? "+" : "−"}${Math.abs(n)}`;
const effectList = (effects: MeterEffects | undefined) =>
  METER_KEYS.filter((k) => effects?.[k]).map((k) => ({ key: k, value: effects![k]! }));

export interface LossContext {
  /** Ceilings before this stake is let go. */
  ceilings: Meters;
  /** First names by character id. */
  name: (id: string) => string;
  money: (n: number) => string;
  /** The label of the step that would have to be redone, or undefined if nothing would reopen. */
  reopens?: string | undefined;
  /** True when a later rescue exists for the surcharge to apply to. */
  surcharge: boolean;
}
/** What letting a stake go costs, in plain words. */
export function lossList(stake: CrisisStake, ctx: LossContext): string[] {
  const out: string[] = [];
  const effects = new Map(effectList(stake.lostEffects).map((e) => [e.key, e.value]));
  for (const key of METER_KEYS) {
    const value = effects.get(key);
    const scar = stake.scar?.[key];
    const label = METER_LABELS[key];
    const top = Math.max(0, ctx.ceilings[key] - (scar ?? 0));
    if (value && scar)
      out.push(`${label} ${signed(value)}, and it can never rise above ${top} again`);
    else if (value) out.push(`${label} ${signed(value)}`);
    else if (scar) out.push(`${label} can never rise above ${top} again`);
  }
  for (const [id, delta] of Object.entries(stake.lostTrust ?? {}))
    out.push(`${ctx.name(id)} trusts you ${delta < 0 ? "less" : "more"} (${signed(delta)})`);
  if (stake.lostCash) out.push(ctx.money(stake.lostCash));
  if (ctx.reopens) out.push(`${ctx.reopens} must be done again`);
  if (stake.staff && ctx.surcharge) out.push("Every later rescue costs 1 DP more");
  return out;
}
