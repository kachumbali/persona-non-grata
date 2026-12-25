import { z } from "zod";
import { holds } from "./rules";
import {
  PICTURES,
  THINGS,
  type Answer,
  type DispatchPack,
  type Facts,
  type Memory,
  type When,
} from "./types";

/**
 * The content checker of "send people to jobs". It is part of `npm run content:check`:
 * content-check.ts runs the schema first and then `checkDispatch`.
 */
export interface DispatchFinding {
  level: "error" | "warning";
  path: string;
  message: string;
}

type Part = string | number;
type Build = (shape: z.ZodRawShape) => z.ZodTypeAny;

/** The shapes of types.ts. `obj` decides whether unknown fields are refused. */
export function dispatchSchema(obj: Build): z.ZodTypeAny {
  const str = z.string().min(1);
  const int = z.number().int();
  const percent = z.number().min(0).max(100);
  const opt = <T extends z.ZodTypeAny>(type: T) => type.optional();
  const when = opt(z.record(z.union([z.string(), z.array(z.string()).min(1)])));
  const facts = opt(z.record(str));
  const memory = obj({
    who: str,
    what: str,
    likes: opt(int),
    tells: opt(obj({ text: str, c: opt(int) })),
  });
  const effect = {
    got: str,
    c: opt(int),
    o: opt(int),
    set: facts,
    tomorrow: facts,
    memory: opt(memory),
  };
  const seen = { things: opt(z.array(str).min(1)), dark: opt(z.boolean()) };
  const outcome = {
    say: z.array(str).min(1).max(2),
    host: opt(z.string()),
    ...effect,
    ...seen,
  };
  const line = { text: str, face: opt(str), c: opt(int), o: opt(int), when, ...seen };
  const headline = { head: str, text: str, ...effect, got: opt(str) };
  /** Checks a value with the type that fits it, so that a finding names the exact field. */
  const fitting = (type: (value: unknown) => z.ZodTypeAny) =>
    z
      .lazy(() => z.any())
      .superRefine((value, context) => {
        const result = type(value).safeParse(value);
        if (!result.success) for (const issue of result.error.issues) context.addIssue(issue);
      });
  // One entry, or a list of entries with conditions.
  const variants = (shape: z.ZodRawShape) =>
    fitting((value) =>
      Array.isArray(value) ? z.array(obj({ ...shape, when })).min(1) : obj(shape),
    );
  // An answer ends the talk with a result, or it goes on with another question.
  const answer = fitting((value) =>
    value && typeof value === "object" && "more" in value
      ? obj({ say: str, then: str, when, more: obj(question), ...seen })
      : obj({ say: str, then: str, when, ...effect, ...seen }),
  );
  const question = {
    ask: variants({ text: z.union([str, z.array(str).min(1).max(2)]) }),
    answers: z.array(answer).min(2),
  };
  const levels = obj({ name: str, what: str, levels: z.array(obj({ to: int, text: str })) });
  const fired = obj({ title: str, who: str, place: str, ...outcome });
  return obj({
    people: z.record(obj({ name: str, role: str, note: str, portrait: str })),
    faces: z.array(str).min(1),
    places: z.record(
      obj({
        name: str,
        x: percent,
        y: percent,
        picture: str,
        zoom: opt(obj({ x: percent, y: percent, scale: z.number().min(1) })),
      }),
    ),
    numbers: obj({ c: levels, o: levels }),
    start: obj({ c: int, o: int }),
    hello: obj({ who: str, say: z.array(str).min(1) }),
    newspaper: str,
    tips: z.array(obj({ id: str, who: str, text: str })),
    jobs: z.array(
      obj({
        id: str,
        place: str,
        host: opt(str),
        ...seen,
        title: str,
        text: str,
        skip: str,
        until: opt(int.min(0).max(2)),
        again: opt(obj({ text: str, skip: str })),
        when,
        who: z.record(variants({ fit: z.enum(["good", "maybe", "risky"]), why: str, ...outcome })),
        you: opt(obj(question)),
        left: variants(outcome),
      }),
    ),
    days: z.array(
      obj({
        day: int.min(1),
        note: str,
        team: z.array(str).min(1),
        you: int.min(0),
        faxes: z.array(
          variants({
            from: str,
            subject: str,
            text: str,
            secret: opt(z.boolean()),
            answers: opt(z.array(answer).min(2)),
            ...seen,
          }),
        ),
        slots: int.min(1),
        back: z.array(str),
        backMax: int.min(0),
        fresh: z.array(str),
        pool: z.array(str),
        call: opt(
          obj({
            from: str,
            ...seen,
            after: int.min(0),
            ...question,
            away: opt(
              obj({ who: str, late: str, outcomes: z.array(obj({ ...outcome, when })).min(1) }),
            ),
          }),
        ),
        evening: z.array(
          obj({
            who: str,
            wants: str,
            ...seen,
            say: z.array(str).min(1),
            answers: z.array(answer).min(1),
          }),
        ),
        paper: opt(obj({ main: variants(headline), small: z.array(variants(headline)) })),
      }),
    ),
    contacts: z.array(
      obj({
        who: str,
        place: str,
        check: str,
        meetings: z.array(obj({ id: str, when, ...question, ...seen })).min(1),
      }),
    ),
    extras: z.array(
      obj({ when, who: opt(str), place: opt(str), say: str, c: opt(int), o: opt(int) }),
    ),
    capacities: z.array(obj({ who: str, when, jobs: int.min(1) })),
    checks: z.array(
      obj({
        id: str,
        label: str,
        fact: str,
        states: z.record(obj({ text: str, mark: z.enum(["ok", "odd", "bad", "open"]), note: str })),
      }),
    ),
    visit: z.array(
      obj({
        id: str,
        title: str,
        place: str,
        face: str,
        check: opt(str),
        when,
        lines: z.array(z.array(obj(line))),
        tales: opt(obj({ max: int.min(1), nobody: obj({ text: str, c: opt(int) }) })),
        question: opt(obj(question)),
      }),
    ),
    verdicts: z.array(
      obj({
        good: opt(int),
        stamp: str,
        say: variants({ text: str }),
      }),
    ),
    fired: obj({ c: fired, o: fired }),
  });
}

/** How many words a text may have. The first pattern that fits its path counts. */
const LIMITS: [RegExp, number][] = [
  [/\.tells\.text$/, 32],
  [/\.what$/, 14],
  [/\.subject$/, 6],
  [/\.from$/, 6],
  [/^checks.*\.text$/, 7],
  [/^checks.*\.note$/, 11],
  [/^visit.*\.text$/, 34],
  [/\.paper\..*\.text$/, 30],
  [/\.head$/, 9],
  [/\.title$/, 7],
  [/\.why$/, 12],
  [/\.skip$/, 17],
  [/\.got$/, 7],
  [/\.wants$/, 15],
  [/\.then$/, 34],
  [/^extras.*\.say$/, 20],
  [/\.say$/, 10],
  [/\.say\[\d+\]$/, 36],
  [/\.text\[\d+\]$/, 32],
  [/\.(text|note)$/, 45],
];

const pathOf = (parts: Part[]): string =>
  parts.reduce<string>((path, part) => {
    if (typeof part === "number") return `${path}[${part}]`;
    if (!/^[\w-]+$/.test(part)) return `${path}["${part}"]`;
    return path ? `${path}.${part}` : part;
  }, "");

/** Every value in the content with its path. */
function* values(value: unknown, parts: Part[] = []): Generator<[unknown, Part[]]> {
  yield [value, parts];
  if (Array.isArray(value))
    for (const [index, item] of value.entries()) yield* values(item, [...parts, index]);
  else if (value && typeof value === "object")
    for (const [key, item] of Object.entries(value)) yield* values(item, [...parts, key]);
}

const list = <T>(value: T | T[]): T[] => (Array.isArray(value) ? value : [value]);

export function checkDispatch(pack: DispatchPack, portraits: Set<string>): DispatchFinding[] {
  const findings: DispatchFinding[] = [];
  const add = (level: DispatchFinding["level"], parts: Part[], message: string) =>
    findings.push({ level, path: pathOf(parts), message });
  const error = (parts: Part[], message: string) => add("error", parts, message);
  const known = (kind: string, ids: Set<string>, id: string | undefined, ...parts: Part[]) => {
    if (id !== undefined && !ids.has(id)) error(parts, `Unknown ${kind} "${id}"`);
  };

  // --- Names ---
  const people = new Set(Object.keys(pack.people));
  const places = new Set(Object.keys(pack.places));
  const jobs = new Set(pack.jobs.map((job) => job.id));
  const checks = new Set(pack.checks.map((check) => check.id));
  const pictures = new Set<string>(PICTURES);
  for (const [id, person] of Object.entries(pack.people))
    known("portrait", portraits, person.portrait, "people", id, "portrait");
  for (const face of pack.faces) known("portrait", portraits, face, "faces");
  for (const [id, place] of Object.entries(pack.places))
    known("picture", pictures, place.picture, "places", id, "picture");
  const things = new Set<string>(THINGS);
  const all = [...values(pack)];
  for (const [value, parts] of all) {
    if (parts.at(-1) === "things")
      for (const thing of value as string[]) known("thing", things, thing, ...parts);
    if (parts.at(-1) === "host" && value) known("person", people, value as string, ...parts);
  }
  known("person", people, pack.hello.who, "hello", "who");
  pack.tips.forEach((tip, i) => known("person", people, tip.who, "tips", i, "who"));
  pack.extras.forEach((extra, i) => {
    known("person", people, extra.who, "extras", i, "who");
    known("place", places, extra.place, "extras", i, "place");
  });
  pack.capacities.forEach((c, i) => known("person", people, c.who, "capacities", i, "who"));
  for (const key of ["c", "o"] as const) {
    known("person", people, pack.fired[key].who, "fired", key, "who");
    known("place", places, pack.fired[key].place, "fired", key, "place");
  }
  pack.jobs.forEach((job, i) => {
    known("place", places, job.place, "jobs", i, "place");
    for (const who of Object.keys(job.who)) known("person", people, who, "jobs", i, "who");
    if (pack.jobs.findIndex((other) => other.id === job.id) !== i)
      error(["jobs", i, "id"], `Duplicate job "${job.id}"`);
    const days = pack.days.filter((d) => [...d.back, ...d.fresh, ...d.pool].includes(job.id));
    if (!days.length) add("warning", ["jobs", i], `The job "${job.id}" is on no day`);
    else
      for (const who of Object.keys(job.who))
        if (!days.some((day) => day.team.includes(who)))
          add(
            "warning",
            ["jobs", i, "who", who],
            `"${who}" is never there on the days of this job`,
          );
  });
  const contacts = new Set(pack.contacts.map((contact) => contact.who));
  const meetings = new Set<string>();
  pack.contacts.forEach((contact, i) => {
    known("person", people, contact.who, "contacts", i, "who");
    known("place", places, contact.place, "contacts", i, "place");
    known("check", checks, contact.check, "contacts", i, "check");
    if (contact.meetings.every((meeting) => meeting.when))
      error(
        ["contacts", i, "meetings"],
        "Nothing for a first visit: every meeting has a condition",
      );
    contact.meetings.forEach(({ id }, m) => {
      if (meetings.has(id))
        error(["contacts", i, "meetings", m, "id"], `Duplicate meeting "${id}"`);
      meetings.add(id);
    });
  });
  const memories = all.flatMap(([value, parts]): [Memory, Part[]][] =>
    parts.at(-1) === "memory" ? [[value as Memory, parts]] : [],
  );
  for (const [{ who }, parts] of memories)
    if (!contacts.has(who))
      error([...parts, "who"], `"${who}" cannot be visited, so nobody can see what they remember`);
  pack.visit.forEach((stop, i) => {
    known("place", places, stop.place, "visit", i, "place");
    known("person", people, stop.face, "visit", i, "face");
    known("check", checks, stop.check, "visit", i, "check");
    stop.lines.forEach((group, g) =>
      group.forEach((line, l) =>
        known("person", people, line.face, "visit", i, "lines", g, l, "face"),
      ),
    );
  });
  pack.days.forEach((day, d) => {
    if (day.day !== d + 1) error(["days", d, "day"], `This is Day ${d + 1}`);
    for (const who of day.team) known("person", people, who, "days", d, "team");
    known("person", people, day.call?.from, "days", d, "call", "from");
    known("person", people, day.call?.away?.who, "days", d, "call", "away", "who");
    day.evening.forEach((talk, t) => known("person", people, talk.who, "days", d, "evening", t));
    for (const key of ["back", "fresh", "pool"] as const)
      for (const id of day[key]) {
        known("job", jobs, id, "days", d, key);
        const index = pack.jobs.findIndex((job) => job.id === id);
        const job = pack.jobs[index];
        if (!job) continue;
        for (const who of day.team)
          if (!job.who[who])
            error(["jobs", index, "who"], `Nothing for "${who}", who is there on Day ${day.day}`);
        if (day.you && !job.you)
          error(["jobs", index, "you"], `The player can go there on Day ${day.day}`);
      }
  });

  // --- Facts: what is set, and what is asked for ---
  const set = new Map<string, Set<string>>([
    ["day", new Set(pack.days.map((day) => String(day.day)))],
    ["ready", new Set(["all", "most", "few"])],
  ]);
  for (const who of contacts) {
    const felt = memories.flatMap(([memory]) => (memory.who === who ? (memory.likes ?? 0) : []));
    const moods = [felt.some((l) => l > 0) && "good", felt.some((l) => l < 0) && "bad"];
    set.set(`mood.${who}`, new Set(moods.filter((word) => word !== false)));
  }
  const setAt: [string, Part[]][] = [];
  const asked = new Map<string, Set<string>>();
  const askedAt: [string, string, Part[]][] = [];
  for (const [value, parts] of all) {
    const key = parts.at(-1);
    if (key === "set" || key === "tomorrow")
      for (const [fact, to] of Object.entries(value as Facts)) {
        set.set(fact, (set.get(fact) ?? new Set()).add(to));
        setAt.push([fact, [...parts, fact]]);
      }
    if (key === "when")
      for (const [fact, options] of Object.entries(value as When))
        for (const option of list(options)) {
          asked.set(fact, (asked.get(fact) ?? new Set()).add(option));
          askedAt.push([fact, option, [...parts, fact]]);
        }
  }
  for (const [fact, option, parts] of askedAt) {
    if (!set.has(fact)) error(parts, `Nothing sets this`);
    else if (option && !set.get(fact)!.has(option))
      error(parts, `Nothing sets this to "${option}"`);
  }
  const checked = new Set(pack.checks.map((check) => check.fact));
  for (const [fact, parts] of setAt)
    if (!asked.has(fact) && !checked.has(fact)) add("warning", parts, "Nothing asks for this");
  pack.checks.forEach((check, i) => {
    for (const value of ["", ...(set.get(check.fact) ?? [])])
      if (!check.states[value]) error(["checks", i, "states"], `Nothing for "${value}"`);
    for (const value of Object.keys(check.states))
      if (value && !set.get(check.fact)?.has(value))
        error(["checks", i, "states", value], "Nothing sets this");
  });

  // --- Variants: one always holds, and none is hidden behind another ---
  const mayBeEmpty = /\.(small|outcomes)(\[\d+\])?$|\.(faxes|lines)\[\d+\]$/;
  for (const [value, parts] of all) {
    if (!Array.isArray(value) || !value.length || parts.at(-1) === "answers") continue;
    const path = pathOf(parts);
    if (!/^(jobs|days|contacts|visit)\W|^verdicts\W/.test(path)) continue;
    if (!value.every((v) => v && typeof v === "object" && !Array.isArray(v))) continue;
    // These are lists of different things, not variants of one.
    if (["evening", "faxes", "meetings"].includes(String(parts.at(-1)))) continue;
    const open = value.findIndex((v) => !(v as { when?: When }).when);
    if (open >= 0 && open < value.length - 1)
      error([...parts, open + 1], "Never reached: the entry before it always holds");
    if (open < 0 && !mayBeEmpty.test(path))
      error(parts, "Nothing holds when none of the conditions does");
  }

  // --- Questions: a real choice in every situation ---
  for (const [value, parts] of all) {
    if (parts.at(-1) !== "answers") continue;
    const answers = value as Pick<Answer, "when">[];
    const facts = new Map<string, Set<string>>();
    for (const [fact, options] of answers.flatMap((a) => Object.entries(a.when ?? {})))
      // Not being set yet counts where an answer asks for it.
      facts.set(fact, new Set([...(facts.get(fact) ?? set.get(fact) ?? []), ...list(options)]));
    let situations: Facts[] = [{}];
    for (const [fact, options] of facts)
      situations = situations.flatMap((s) => [...options].map((v) => ({ ...s, [fact]: v })));
    const talk = parts.includes("evening");
    for (const situation of situations)
      if (answers.filter((a) => holds(a.when, situation)).length < (talk ? 1 : 2))
        error(parts, `Fewer than two answers when ${JSON.stringify(situation)}`);
  }

  // --- Words ---
  for (const [value, parts] of all) {
    if (typeof value !== "string") continue;
    const path = pathOf(parts);
    if (/["']/.test(value)) add("warning", parts, `Straight quote in “${value.slice(0, 40)}”`);
    const words = value.trim().split(/\s+/).length;
    const limit = LIMITS.find(([pattern]) => pattern.test(path))?.[1] ?? Infinity;
    if (words > limit) add("warning", parts, `${words} words (at most ${limit})`);
  }
  return findings;
}
