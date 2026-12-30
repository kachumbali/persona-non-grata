/**
 * Asking people out: by call or text, to a place that suits them, at a time that suits them. Pure:
 * the store carries it out. What people say is in the chapter's invites.json.
 */
import { activeChapter } from "./chapters";
import type { CampaignCharacter, CampaignVenue, TableChoice } from "./chapters/types";
import { PLACE_BLOCKS } from "./chapters/types";
import { firstName } from "./economy";
import { languageRoll } from "./languages";
import { campaign, hospitalityScene, lastDay } from "./rules";
import { fill } from "./secretary";
import type { GameState } from "./store";
import { characterOf, outside, teamPack } from "./team";

export interface Ask {
  guest: string;
  venue: string;
  day: number;
  block: number;
  by: "call" | "text";
}
export interface Outing extends Ask {
  id: number;
  /**
   * `asked`: a text without an answer yet. `offer`: they suggest this time and place instead.
   * `silent`: nobody picked up. `off`: called off, or too late to accept.
   */
  state: "asked" | "offer" | "agreed" | "no" | "silent" | "done" | "missed" | "off";
  /** What they said or wrote last. */
  reply: string;
  /** What the player asked for, where they suggested something else. */
  first?: { venue: string; day: number; block: number };
  /** An answer that the player has not read yet. */
  news?: boolean;
}
type State = Pick<
  GameState,
  | "outings"
  | "metPeople"
  | "colleagues"
  | "seed"
  | "day"
  | "block"
  | "team"
  | "pending"
  | "storyFlags"
  | "location"
>;

/** Trust lost when the player does not come, calls it off in time, or calls it off now. */
export const NO_SHOW = 6;
export const CALLED_OFF = 1;
export const CALLED_OFF_LATE = 3;

const person = (id: string) => campaign().characters.find((c) => c.id === id);
export const venueOf = (id: string): CampaignVenue | undefined =>
  campaign().venues.find((v) => v.id === id);
export const isStaff = (id: string): boolean =>
  person(id)?.location === activeChapter().manifest.officeLocation;
const EVENING = 3;
export const isCoffee = (block: number): boolean => block === 0 || block === 2;
export const mealName = (block: number): string => ["coffee", "lunch", "coffee", "dinner"][block]!;
/** “a coffee”, “lunch”. */
export const aMeal = (block: number): string => (isCoffee(block) ? "a coffee" : mealName(block));
/** “at Auntie’s Courtyard”, “in the embassy kitchen”. */
export const atVenue = (id: string): string => {
  const name = venueOf(id)?.name ?? "";
  return inHouse(id) ? `in the ${name[0]?.toLowerCase()}${name.slice(1)}` : `at ${name}`;
};
/** The kitchen is the only place that needs no way there. */
const inHouse = (venue: string) => venueOf(venue)?.guests === "staff";

/** “this afternoon”, “tomorrow at midday”. */
export function whenText(now: Pick<GameState, "day">, day: number, block: number): string {
  if (day === now.day)
    return ["this morning", "today at midday", "this afternoon", "this evening"][block]!;
  const part = ["in the morning", "at midday", "in the afternoon", "in the evening"][block]!;
  return day === now.day + 1 ? `tomorrow ${part.replace("in the ", "")}` : `on Day ${day} ${part}`;
}

/** Why the player does not take this guest there in this part of the day; null if they can. */
export function unsuitable(venueId: string, guest: string, block: number): string | null {
  const venue = venueOf(venueId);
  if (!venue || !person(guest)) return "That is not possible.";
  if (venue.guests === "staff" && !isStaff(guest)) return `${venue.name} is only for the team.`;
  if (venue.guests === "outside" && isStaff(guest))
    return `Capital does not pay for ${venue.name} when only colleagues eat there.`;
  if (venue.notFor?.includes(guest))
    return `${firstName(guest)} must not be seen at ${venue.name}.`;
  if (!venue.open.includes(PLACE_BLOCKS[block]!)) return `${venue.name} is closed then.`;
  return null;
}
export const placesFor = (guest: string, block: number): CampaignVenue[] =>
  campaign().venues.filter((v) => !unsuitable(v.id, guest, block));
export const likesPlace = (guest: string, venue: CampaignVenue): boolean =>
  !!person(guest)?.likes.includes(venue.setting);

/** Everybody whose number the player has: the team, and the people they have met. */
export const contacts = (s: Pick<State, "metPeople">): CampaignCharacter[] =>
  campaign().characters.filter((c) => isStaff(c.id) || s.metPeople.includes(c.id));

const LIVE: Outing["state"][] = ["asked", "offer", "agreed"];
export const isLive = (o: Outing): boolean => LIVE.includes(o.state);

export interface Time {
  day: number;
  block: number;
  /** Why it cannot be this one. */
  problem?: string;
}
/** What is left of today, and tomorrow. */
export function timesFor(s: State, guest: string, by: Ask["by"]): Time[] {
  const times: Time[] = [];
  for (let at = s.block; at < 8; at++) {
    const day = s.day + Math.floor(at / 4);
    const block = at % 4;
    if (day > lastDay()) break;
    const other = s.outings.find((o) => o.day === day && o.block === block && isLive(o));
    const same = s.outings.find(
      (o) => o.guest === guest && o.day === day && (isLive(o) || o.state === "done"),
    );
    const eaten = at === s.block && s.pending.some((p) => p.kind === "social");
    const problem = other
      ? `You already meet ${firstName(other.guest)} then.`
      : eaten
        ? "You have had your break already."
        : same
          ? `You already meet ${firstName(guest)} on that day.`
          : by === "text" && at === s.block
            ? "That is now. Call, if you cannot wait for an answer."
            : undefined;
    times.push({ day, block, ...(problem ? { problem } : {}) });
  }
  return times;
}

/** The trust a guest needs to come. */
export const trustNeeded = (guest: string, block: number): number =>
  (isCoffee(block) ? 25 : block === EVENING ? 45 : 35) - (isStaff(guest) ? 5 : 0);

export const onJob = (s: Pick<State, "team">, guest: string): boolean =>
  !!s.team && outside(teamPack(), s.team).some((who) => characterOf(who) === guest);

export type Answer = {
  kind: "yes" | "time" | "place" | "no" | "silent";
  reply: string;
  day: number;
  block: number;
  venue: string;
};

/** What they say. The same question at the same moment always gets the same answer. */
export function answerTo(s: State, ask: Ask): Answer {
  const data = activeChapter().invites;
  const lines = data?.people[ask.guest];
  const at = { day: ask.day, block: ask.block, venue: ask.venue };
  const say = (kind: Answer["kind"], text = "", change: Partial<Answer> = {}): Answer => {
    const to = { ...at, ...change };
    const values = {
      name: firstName(ask.guest),
      when: whenText(s, to.day, to.block),
      place: venueOf(to.venue)?.name ?? "",
    };
    const reply = fill(text, values).replace(/(^|[.!?] )([a-z])/g, (all) => all.toUpperCase());
    return { kind, reply, ...to };
  };
  const trust = s.colleagues[ask.guest]?.trust ?? 0;
  if (ask.by === "call") {
    if (onJob(s, ask.guest)) return say("silent", data?.away);
    if (languageRoll(s.seed, `ring:${ask.guest}:${s.day}:${s.block}`) % 7 === 0)
      return say("silent", data?.silent);
  }
  if (trust < trustNeeded(ask.guest, ask.block)) return say("no", lines?.no);
  const busy = (t: Time) => languageRoll(s.seed, `busy:${ask.guest}:${t.day}:${t.block}`) % 5 === 0;
  // The best place for them then: one they like, or at least one that they do not dislike.
  const guest = person(ask.guest);
  const rank = (v: CampaignVenue) =>
    guest?.likes.includes(v.setting) ? 2 : guest?.dislikes.includes(v.setting) ? 0 : 1;
  const best = (block: number) =>
    placesFor(ask.guest, block).sort((a, b) => rank(b) - rank(a) || a.cost - b.cost)[0];
  if (busy(ask)) {
    const free = timesFor(s, ask.guest, ask.by).filter(
      (t) =>
        !t.problem &&
        !(t.day === s.day && t.block === s.block) &&
        !(t.day === ask.day && t.block === ask.block) &&
        !busy(t) &&
        trust >= trustNeeded(ask.guest, t.block) &&
        placesFor(ask.guest, t.block).length,
    );
    const next = free.find((t) => isCoffee(t.block) === isCoffee(ask.block)) ?? free[0];
    if (!next) return say("no", lines?.no);
    const venue = unsuitable(ask.venue, ask.guest, next.block) ? best(next.block)!.id : ask.venue;
    return say("time", lines?.busy, { day: next.day, block: next.block, venue });
  }
  const venue = venueOf(ask.venue);
  const better = best(ask.block);
  if (venue && better && rank(venue) === 0 && rank(better) > 0)
    return say("place", lines?.place, { venue: better.id });
  return say("yes", lines?.yes);
}

export const stateAfter: Record<Answer["kind"], Outing["state"]> = {
  yes: "agreed",
  time: "offer",
  place: "offer",
  no: "no",
  silent: "silent",
};
/** The invitation with the answer to it. */
export function answered(o: Outing, answer: Answer): Outing {
  const changed = answer.kind === "time" || answer.kind === "place";
  return {
    ...o,
    state: stateAfter[answer.kind],
    reply: answer.reply,
    ...(changed
      ? {
          first: { venue: o.venue, day: o.day, block: o.block },
          day: answer.day,
          block: answer.block,
          venue: answer.venue,
        }
      : {}),
  };
}

/** The guest who waits for the player in this part of the day. */
export const outingNow = (s: Pick<State, "outings" | "day" | "block">): Outing | undefined =>
  s.outings.find((o) => o.state === "agreed" && o.day === s.day && o.block === s.block);

/** The player's own points: the way there and back, and the time at the table. */
export function outingTime(s: Pick<State, "location">, venue: string): number {
  const there = inHouse(venue) || venueOf(venue)?.location === s.location;
  return there ? 1 : 2;
}
/** Why the player cannot go there from where they are. */
export const cannotGo = (s: State, o: Pick<Outing, "venue" | "guest">): string | null =>
  inHouse(o.venue) && s.location !== activeChapter().manifest.officeLocation
    ? `${venueOf(o.venue)?.name} is at the embassy. Go back there first.`
    : onJob(s, o.guest)
      ? `${firstName(o.guest)} is still out on the job that you gave them.`
      : null;

export interface TableScene {
  title: string;
  context?: string;
  text: string;
  choices: (Omit<TableChoice, "result"> & { result: string })[];
  /** The scene in hospitality.json that this is. */
  scene?: string;
  /** What the store remembers after an answer. */
  flag?: (choice: string) => string;
}
/** What happens at the table: a written scene, the first meal, what they remember, or a chat. */
export function tableScene(
  s: Pick<State, "storyFlags">,
  guest: string,
  venue: string,
  block: number,
): TableScene | null {
  const data = activeChapter().invites;
  const name = firstName(guest);
  const written = hospitalityScene(guest, venue, s.storyFlags);
  if (written)
    return {
      title: written.scene.title,
      context: written.context,
      text: written.text,
      choices: written.scene.choices,
      scene: written.scene.id,
    };
  if (!data) return null;
  const table = data.people[guest]?.table;
  const title = `${mealName(block)[0]!.toUpperCase()}${mealName(block).slice(1)} with ${name}`;
  const chosen = table?.choices.find((c) => s.storyFlags.includes(`table:${guest}:${c.id}`));
  const small = isCoffee(block) || inHouse(venue);
  // The first meal is for a real table; a coffee or the kitchen is only a chat.
  if (table && !chosen && !small)
    return {
      title,
      text: table.text,
      choices: table.choices,
      flag: (choice) => `table:${guest}:${choice}`,
    };
  const choices = data.again.choices.map((c) => ({ ...c, label: fill(c.label, { name }) }));
  if (chosen?.later && !s.storyFlags.includes(`table:${guest}:again`))
    return { title, text: chosen.later, choices, flag: () => `table:${guest}:again` };
  return {
    title,
    text: fill(isCoffee(block) ? data.again.coffee : data.again.text, { name }),
    choices,
  };
}

/** “Lunch with Sola at Auntie’s Courtyard”. */
export const mealTitle = (o: Pick<Outing, "guest" | "venue" | "block">): string => {
  const meal = mealName(o.block);
  return `${meal[0]!.toUpperCase()}${meal.slice(1)} with ${firstName(o.guest)} ${atVenue(o.venue)}`;
};
