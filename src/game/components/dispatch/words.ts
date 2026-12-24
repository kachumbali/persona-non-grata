import { dayOf, YOU } from "../../dispatch/rules";
import type { DispatchPack } from "../../dispatch/types";

export const nameOf = (pack: DispatchPack, id: string): string =>
  id === YOU ? "You" : (pack.people[id]?.name ?? id);

/** The name on a picture, where there is little space: “Harbour master” for “The harbour master”. */
export const labelOf = (pack: DispatchPack, id: string): string =>
  nameOf(pack, id).replace(/^The (.)/, (_, first: string) => first.toUpperCase());

/** “Sola goes”, “You go”. */
export const goes = (pack: DispatchPack, id: string): string =>
  `${nameOf(pack, id)} ${id === YOU ? "go" : "goes"}`;

/** “Anselm”, “Anselm and Sola”, “Anselm, Sola and Pavel”. */
export const listed = (names: string[]): string =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

export const signed = (change: number): string => `${change > 0 ? "+" : "−"}${Math.abs(change)}`;

/** What a player who goes in person should know: there is no fit, but the phone is not answered. */
export function youGo(pack: DispatchPack, day: number): string {
  const answers = dayOf(pack, day)?.call.away?.who;
  const phone = answers ? ` ${nameOf(pack, answers)} answers the phone while you are out.` : "";
  return `You decide there what to say.${phone}`;
}
