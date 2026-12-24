import { create } from "zustand";
import { persist } from "zustand/middleware";
import { z } from "zod";
import { activeChapter } from "../chapters";
import * as rules from "./rules";
import type { DispatchState, Trip } from "./rules";
import type { DispatchPack } from "./types";

/**
 * The saved game of "send people to jobs". It has its own key in the browser storage, apart from
 * the save slots of the old form, which it never touches.
 */
export const DISPATCH_KEY = "persona-non-grata-dispatch";
export const DISPATCH_VERSION = 1;

/** The content of the active chapter. The title screen only offers the new form where it exists. */
export function dispatchPack(): DispatchPack {
  const pack = activeChapter().dispatch;
  if (!pack) throw new Error(`Chapter ${activeChapter().manifest.id} has no jobs`);
  return pack;
}

const texts = z.array(z.string());
const facts = z.record(z.string());
const number = z.number().min(0).max(rules.NUMBER_MAX);
const moment = z.object({
  id: z.string(),
  title: z.string(),
  place: z.string(),
  faces: texts,
  things: texts.optional(),
  dark: z.boolean().optional(),
  fax: z
    .object({ from: z.string(), text: z.string(), secret: z.boolean().optional() })
    .optional(),
  lines: texts,
  voices: texts.optional(),
  waiting: z.array(z.object({ index: z.number(), say: z.string() })).optional(),
  picked: z.string().optional(),
  got: z.string().optional(),
  c: z.number(),
  o: z.number(),
  checks: z
    .array(z.object({ id: z.string(), was: z.enum(["ok", "odd", "bad", "open"]) }))
    .optional(),
  memory: z.object({ who: z.string(), likes: z.number() }).optional(),
  phone: z.boolean().optional(),
  nobody: z.boolean().optional(),
});
const trip = z.object({ kind: z.enum(["job", "person"]), id: z.string() });
const stateSchema = z.object({
  face: z.string().nullable(),
  day: z.number(),
  phase: z.enum([
    "who",
    "hello",
    "paper",
    "fax",
    "town",
    "you",
    "steps",
    "evening",
    "talk",
    "visit",
    "end",
  ]),
  c: number,
  o: number,
  facts,
  today: facts,
  tomorrow: facts,
  by: facts,
  jobs: texts,
  shown: texts,
  left: texts,
  sent: facts,
  trips: z.array(trip),
  steps: z.array(
    z.union([
      z.object({ kind: z.literal("job"), job: z.string(), who: z.string().nullable() }),
      z.object({ kind: z.literal("meet"), who: z.string(), meeting: z.string() }),
      z.object({ kind: z.literal("call"), away: z.boolean() }),
    ]),
  ),
  step: z.number(),
  memories: z.array(
    z.object({
      day: z.number(),
      who: z.string(),
      what: z.string(),
      likes: z.number().optional(),
      tells: z.object({ text: z.string(), c: z.number().optional() }).optional(),
    }),
  ),
  met: texts,
  path: z.array(z.number()),
  fax: z.number().nullable(),
  paper: z.array(z.object({ head: z.string(), text: z.string() }).passthrough()).nullable(),
  talk: z.number().nullable(),
  stop: z.string().nullable(),
  now: moment.nullable(),
  over: z.enum(["c", "o"]).nullable(),
  log: z.array(
    z.object({
      day: z.number(),
      title: z.string(),
      who: z.string().nullable(),
      got: z.string(),
      c: z.number(),
      o: z.number(),
    }),
  ),
  seen: texts,
});

/** A saved game this version can go on with: complete, and about jobs and people that exist. */
export function readGame(pack: DispatchPack, value: unknown): DispatchState | null {
  const result = stateSchema.safeParse(value);
  if (!result.success) return null;
  const game = result.data as DispatchState;
  const day = rules.dayOf(pack, game.day);
  const contact = (id: string) => pack.contacts.find(({ who }) => who === id);
  const job = (id: string) => rules.jobOf(pack, id) !== undefined;
  const usable =
    day !== undefined &&
    game.jobs.every(job) &&
    game.trips.every(({ kind, id }) => (kind === "job" ? job(id) : contact(id))) &&
    game.memories.every(({ who }) => contact(who)) &&
    game.steps.every((step) => {
      if (step.kind === "job") return job(step.job);
      return (
        step.kind === "call" || contact(step.who)?.meetings.some((m) => m.id === step.meeting)
      );
    }) &&
    (game.phase !== "fax" || day.faxes[game.fax ?? -1] !== undefined) &&
    (game.phase !== "visit" || pack.visit.some((stop) => stop.id === game.stop)) &&
    (!["fax", "steps", "talk", "visit"].includes(game.phase) || game.now !== null) &&
    (!game.now || pack.places[game.now.place] !== undefined);
  return usable ? game : null;
}

interface DispatchStore {
  game: DispatchState;
  /** Tips the player has read, also in earlier games. */
  tips: string[];
  /** There is a game to go on with. */
  started: () => boolean;
  restart: () => void;
  choose: (face: string) => void;
  begin: () => void;
  send: (job: string, who: string) => void;
  toYou: () => void;
  toTeam: () => void;
  go: (trip: Trip) => void;
  startDay: () => void;
  answer: (index: number) => void;
  talkTo: (index: number) => void;
  next: () => void;
  dismissTip: (id: string) => void;
}

export const useDispatch = create<DispatchStore>()(
  persist(
    (set, get) => {
      const play = (change: (pack: DispatchPack, game: DispatchState) => DispatchState) =>
        set({ game: change(dispatchPack(), get().game) });
      return {
        game: rules.newGame(dispatchPack()),
        tips: [],
        started: () => !["who", "hello"].includes(get().game.phase),
        restart: () => play((pack, game) => rules.newGame(pack, game.seen)),
        choose: (face) => play((pack, game) => rules.choose(pack, game, face)),
        begin: () => play(rules.begin),
        send: (job, who) => play((pack, game) => rules.send(pack, game, job, who)),
        toYou: () => play(rules.toYou),
        toTeam: () => play((_, game) => rules.toTeam(game)),
        go: (trip) => play((pack, game) => rules.go(pack, game, trip)),
        startDay: () => play(rules.startDay),
        answer: (index) => play((pack, game) => rules.answer(pack, game, index)),
        talkTo: (index) => play((pack, game) => rules.talkTo(pack, game, index)),
        next: () => play(rules.next),
        dismissTip: (id) => {
          if (!get().tips.includes(id)) set({ tips: [...get().tips, id] });
        },
      };
    },
    {
      name: DISPATCH_KEY,
      version: DISPATCH_VERSION,
      partialize: ({ game, tips }) => ({ game, tips }),
      merge: (stored, current) => {
        const file = (stored ?? {}) as { game?: unknown; tips?: unknown };
        const tips = texts.safeParse(file.tips);
        return {
          ...current,
          game: readGame(dispatchPack(), file.game) ?? current.game,
          tips: tips.success ? tips.data : [],
        };
      },
    },
  ),
);
