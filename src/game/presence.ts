/**
 * Who is where, when. A character stands in their location only in the blocks listed in their
 * `hours`; without `hours` they are always there. Pure: the screens, the store and the simulator
 * all read presence from here.
 */
import { activeChapter } from "./chapters";
import { PLACE_BLOCKS, type CampaignCharacter, type PlaceBlock } from "./chapters/types";

export type Timed = { hours?: PlaceBlock[] | undefined };

const characters = () => activeChapter().campaign.characters;
const find = (id: string) => characters().find((c) => c.id === id);

/** Whether someone with these hours is in during the block. An unknown block counts as present. */
export function presentAt(person: Timed | undefined, block: number | undefined): boolean {
  if (!person?.hours || block === undefined) return true;
  const name = PLACE_BLOCKS[block];
  return !name || person.hours.includes(name);
}

export function isPresent(characterId: string, block: number): boolean {
  const person = find(characterId);
  return !!person && presentAt(person, block);
}

/** Everyone who belongs to the location, in or out. */
export const regularsOf = (locationId: string): CampaignCharacter[] =>
  characters().filter((c) => c.location === locationId);

export const peopleAt = (locationId: string, block: number): CampaignCharacter[] =>
  regularsOf(locationId).filter((c) => presentAt(c, block));

export const absentFrom = (locationId: string, block: number): CampaignCharacter[] =>
  regularsOf(locationId).filter((c) => !presentAt(c, block));

export interface NextBlock {
  block: number;
  /** True when that block falls on the following day. */
  tomorrow: boolean;
}

/** The next block after this one in which the person is in; null if they never are. */
export function nextBlockPresent(characterId: string, block: number): NextBlock | null {
  const person = find(characterId);
  if (!person) return null;
  for (let step = 1; step <= PLACE_BLOCKS.length; step++) {
    const next = (block + step) % PLACE_BLOCKS.length;
    if (presentAt(person, next)) return { block: next, tomorrow: block + step >= 4 };
  }
  return null;
}

/** The blocks in which anyone at all is at the location. */
export const placeHours = (locationId: string): number[] =>
  PLACE_BLOCKS.flatMap((_, block) => (peopleAt(locationId, block).length ? [block] : []));

const FROM = ["from the morning", "from midday", "from the afternoon", "from the evening"];
const AT = ["in the morning", "at midday", "in the afternoon", "in the evening"];
const THIS = ["this morning", "at midday", "this afternoon", "this evening"];

/** "this morning", "at midday": the block the player is in. */
export const nowPhrase = (block: number): string => THIS[block] ?? "now";

/** "from midday", "back in the morning": when the next chance to find them is. */
function whenPhrase(next: NextBlock): string {
  if (!next.tomorrow) return FROM[next.block]!;
  return next.block === 0 ? `back ${AT[0]}` : `back tomorrow ${FROM[next.block]}`;
}

export function awayText(characterId: string, block: number): string {
  const next = nextBlockPresent(characterId, block);
  return next ? whenPhrase(next) : "not expected";
}

/** "closed, opens in the morning" for a place with nobody in it; empty when someone is in. */
export function closedText(locationId: string, block: number): string {
  if (peopleAt(locationId, block).length) return "";
  const hours = placeHours(locationId);
  const next = hours.find((b) => b > block) ?? hours[0];
  return next === undefined ? "closed" : `closed, opens ${AT[next]}`;
}

const NAMES = ["morning", "midday", "afternoon", "evening"];

/** "all day and evening", "morning to afternoon": someone's usual hours. */
export function hoursText(person: Timed): string {
  const blocks = PLACE_BLOCKS.flatMap((_, block) => (presentAt(person, block) ? [block] : []));
  if (blocks.length === PLACE_BLOCKS.length) return "all day and evening";
  const first = blocks[0]!;
  const last = blocks[blocks.length - 1]!;
  if (first === last) return `${NAMES[first]} only`;
  if (last - first + 1 === blocks.length) return `${NAMES[first]} to ${NAMES[last]}`;
  return blocks.map((b) => NAMES[b]).join(", ");
}

/** Why the store refuses to let the player talk to someone who has gone. */
export function absenceReason(characterId: string, block: number): string {
  const name = find(characterId)?.name ?? "They";
  return `${name} is not here ${nowPhrase(block)}: ${awayText(characterId, block)}.`;
}
