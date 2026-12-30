/**
 * The shapes of the "send people to jobs" content. See docs/work-packages/N-01-send-people.md and
 * N-02-fax-visits-memory.md.
 */

/** Facts are what the player's choices left behind, for example `permit: "ship"`. */
export type Facts = Record<string, string>;

/** Every fact named here must have one of its values. An empty string means "not set". */
export type When = Record<string, string | string[]>;

/** One entry, or a list from which the first one whose `when` holds is used. */
export type Variants<T> = T | (T & { when?: When })[];

/** The things that can be seen in a scene. Their pictures belong to the screens: src/assets/things. */
export const THINGS = [
  "barrels",
  "barrels-army",
  "barrier",
  "bed",
  "bicycle",
  "biscuit",
  "boat",
  "bus",
  "cake",
  "camera",
  "candle",
  "car",
  "cat",
  "cat-other",
  "cats",
  "chair",
  "cheese",
  "chicken",
  "coffee",
  "fireworks",
  "flag",
  "flag-arrow",
  "flag-new",
  "flag-wrong",
  "flowers",
  "form",
  "frame",
  "generator",
  "goat",
  "goat-badge",
  "goat-lying",
  "golf",
  "hay",
  "key",
  "lamp",
  "letter",
  "newspaper",
  "notebook",
  "page",
  "pages",
  "parrot",
  "permit",
  "permit-ship",
  "phone",
  "plane",
  "plane-tied",
  "plaque",
  "plaque-wrong",
  "police",
  "police-many",
  "present",
  "pump",
  "queue",
  "reports",
  "rocket",
  "rose",
  "safe",
  "sash",
  "ship",
  "soup",
  "soup-garlic",
  "stamp",
  "statement",
  "suitcase",
  "taxi",
  "trumpet",
  "water",
  "wedding",
  "wine",
] as const;

/** What is seen in a scene besides the place and the people. */
export interface Seen {
  /** From THINGS. */
  things?: string[];
  /** It is night, or there is no light. */
  dark?: boolean;
}

export type Fit = "good" | "maybe" | "risky";
export type Mark = "ok" | "odd" | "bad" | "open";

/** Something a person in the city does not forget. */
export interface Memory {
  /** One of the contacts. */
  who: string;
  /** What it was, said to the player: “You asked how he is.” */
  what: string;
  /** The person likes the player more or less for it. */
  likes?: number;
  /** What the person tells the adviser on the last evening, and what Capital makes of it. */
  tells?: { text: string; c?: number };
}

export interface Effect {
  /** What the player got, in a few words. */
  got: string;
  /** Change of Capital, the government at home. */
  c?: number;
  /** Change of Ombrazia, the host country. */
  o?: number;
  /** Facts that stay. */
  set?: Facts;
  /** Facts that hold during the next day only. */
  tomorrow?: Facts;
  memory?: Memory;
}

/** What happened, in one or two short paragraphs. */
export interface Outcome extends Effect, Seen {
  say: string[];
  /** Who is met there, when it is not the host of the job. An empty string: nobody. */
  host?: string;
}

/** Sending one person to one job: how well it fits, why, and what happens. */
export interface Sending extends Outcome {
  fit: Fit;
  why: string;
}

/** One thing the player can say, and what follows from it. */
export interface Answer extends Effect, Seen {
  say: string;
  then: string;
  when?: When;
}

/** One thing the player can say that does not end the talk: the other one asks again. */
export interface Turn extends Seen {
  say: string;
  then: string;
  when?: When;
  more: Question;
}

/** Somebody speaks, in one or two paragraphs, and the player answers. */
export interface Question {
  ask: Variants<{ text: string | string[] }>;
  answers: (Answer | Turn)[];
}

export interface Job extends Seen {
  id: string;
  place: string;
  /** Who is met there, if anybody: an id from the cast. */
  host?: string;
  title: string;
  text: string;
  /** What happens if nobody goes. */
  skip: string;
  /** The last part of the day in which somebody can go: 0 is the morning. Without it, 2. */
  until?: number;
  /** Used instead when the job was left the day before. */
  again?: { text: string; skip: string };
  /** The job exists only while this holds. */
  when?: When;
  who: Record<string, Variants<Sending>>;
  /** The player goes in person. */
  you?: Question;
  left: Variants<Outcome>;
}

export interface Call extends Question, Seen {
  from: string;
  /** Rings after this many scenes. */
  after: number;
  /**
   * The player is out: who answers, and what comes of it. When no outcome holds, that person
   * hands the call to the player, with `late` as the first line.
   */
  away?: { who: string; late: string; outcomes: (Outcome & { when?: When })[] };
}

/** One paper of the fax machine. */
export interface Fax extends Seen {
  from: string;
  subject: string;
  text: string;
  /** It arrives in code and has to be decoded first. */
  secret?: boolean;
  /** Without answers the player only reads it. */
  answers?: (Answer | Turn)[];
}

/** One conversation with somebody in the city. */
export interface Meeting extends Question, Seen {
  id: string;
  when?: When;
}

/** Somebody in the city whom the player can visit, always in the same place. */
export interface Contact {
  who: string;
  place: string;
  /** The line of the adviser's list this person can help with. */
  check: string;
  /** A visit plays the first one that holds and has not taken place yet. */
  meetings: Meeting[];
}

/** Somebody who wants to talk in the evening. */
export interface Talk extends Seen {
  who: string;
  /** What it is about, as shown before the player chooses. */
  wants: string;
  say: string[];
  answers: Answer[];
}

export interface Headline extends Partial<Effect> {
  head: string;
  text: string;
}

export interface Day {
  day: number;
  note: string;
  team: string[];
  /** To how many places the player can go in person. */
  you: number;
  /** The papers of the morning. Of each entry the first one that holds comes, or none. */
  faxes: Variants<Fax>[];
  slots: number;
  /** Jobs that come back from earlier days, most important first; at most `backMax` of them. */
  back: string[];
  backMax: number;
  /** New jobs that belong to this day. */
  fresh: string[];
  /** Jobs that fill up the list, those the player has seen least first. */
  pool: string[];
  call?: Call;
  /** Empty on the last day: the visit takes its place. */
  evening: Talk[];
  /** The morning newspaper: a main story and small ones. */
  paper?: { main: Variants<Headline>; small: Variants<Headline>[] };
}

export interface Person {
  name: string;
  role: string;
  note: string;
  portrait: string;
}

/** The painted pictures a place can use; the files belong to the screens. */
export const PICTURES = [
  "town",
  "embassy",
  "ministry",
  "un",
  "eu",
  "golf",
  "press",
  "bar",
] as const;

export interface Place {
  name: string;
  /** Position of its sign on the town picture, in percent. */
  x: number;
  y: number;
  /** One of PICTURES. */
  picture: string;
  /** For places without a picture of their own: the part of the town that is shown. */
  zoom?: { x: number; y: number; scale: number };
}

/** Something extra that happens in a scene because of an earlier choice. */
export interface Extra {
  when: When;
  who?: string;
  place?: string;
  say: string;
  c?: number;
  o?: number;
}

/** A person who can do more than one job while `when` holds. */
export interface Capacity {
  who: string;
  when: When;
  jobs: number;
}

/** One line of the adviser's list. */
export interface Check {
  id: string;
  label: string;
  fact: string;
  states: Record<string, { text: string; mark: Mark; note: string }>;
}

export interface VisitLine extends Seen {
  text: string;
  face?: string;
}

export interface Stop {
  id: string;
  title: string;
  place: string;
  face: string;
  /** The line of her list that is tested here: her note about it follows the scene. */
  check?: string;
  /** Shown only while this holds. */
  when?: When;
  /** Each group gives the first line that holds, or nothing. */
  lines: (VisitLine & { when?: When; c?: number; o?: number })[][];
  /**
   * Then up to `max` people from the city tell what they remember of the player; `nobody` is
   * said when there is nobody who remembers anything.
   */
  tales?: { max: number; nobody: { text: string; c?: number } };
  question?: Question;
}

export interface Verdict {
  /** At least so many things on the list are arranged. */
  good?: number;
  stamp: string;
  say: Variants<{ text: string }>;
}

export interface DispatchPack {
  people: Record<string, Person>;
  /** Faces the player can choose from (portrait ids). */
  faces: string[];
  places: Record<string, Place>;
  /** Names of the two numbers and what a value means, from low to high. */
  numbers: Record<
    "c" | "o",
    { name: string; what: string; levels: { to: number; text: string }[] }
  >;
  start: { c: number; o: number };
  hello: { who: string; say: string[] };
  /** The name of the newspaper that opens a day. */
  newspaper: string;
  tips: { id: string; who: string; text: string }[];
  jobs: Job[];
  days: Day[];
  contacts: Contact[];
  extras: Extra[];
  capacities: Capacity[];
  checks: Check[];
  visit: Stop[];
  verdicts: Verdict[];
  fired: Record<"c" | "o", Outcome & { title: string; who: string; place: string }>;
}
