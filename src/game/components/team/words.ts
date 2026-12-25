import { mood, YOU, type DispatchState } from "../../dispatch/rules";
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

/** How somebody in the city feels about the player, if they feel anything special. */
export function feels(game: DispatchState, who: string) {
  const now = mood(game, who);
  return now ? { mood: now, text: now === "good" ? "likes you" : "is annoyed with you" } : null;
}

/** Until when somebody can go, by the last part of the day. */
export const BY_WHEN = ["until noon", "until the afternoon", "until this evening"];
