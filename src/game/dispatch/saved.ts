import { z } from "zod";
import * as rules from "./rules";
import type { DispatchState } from "./rules";
import type { DispatchPack } from "./types";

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
  fax: z.object({ from: z.string(), text: z.string(), secret: z.boolean().optional() }).optional(),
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
      return step.kind === "call" || contact(step.who)?.meetings.some((m) => m.id === step.meeting);
    }) &&
    (game.phase !== "fax" || day.faxes[game.fax ?? -1] !== undefined) &&
    (game.phase !== "visit" || pack.visit.some((stop) => stop.id === game.stop)) &&
    (!["fax", "steps", "talk", "visit"].includes(game.phase) || game.now !== null) &&
    (!game.now || pack.places[game.now.place] !== undefined);
  return usable ? game : null;
}
