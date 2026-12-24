import type {
  Answer,
  Day,
  DispatchPack,
  Effect,
  Facts,
  Fit,
  Headline,
  Job,
  Mark,
  Outcome,
  Question,
  Seen,
  Stop,
  Variants,
  Verdict,
  When,
} from "./types";

/**
 * The rules of "send people to jobs". Everything here is a pure function of the content and the
 * saved state: no randomness, no clock. See docs/work-packages/N-01-send-people.md.
 */

/** The player among the people who can be sent. */
export const YOU = "you";
export const NUMBER_MAX = 10;

export type Phase =
  "who" | "hello" | "paper" | "town" | "steps" | "evening" | "talk" | "visit" | "end";

export type Step =
  { kind: "job"; job: string; who: string | null } | { kind: "call"; away: boolean };

/**
 * What the current scene shows. It is saved, so a reload shows the same words again. The things
 * and the light are those of the result, else those of the job, the call or the talk.
 */
export interface Moment extends Seen {
  id: string;
  title: string;
  place: string;
  /** People in the picture: whoever was sent, then whoever is met. */
  faces: string[];
  lines: string[];
  /** Set while the player has to answer. */
  waiting?: { index: number; say: string }[];
  /** What the player answered. */
  picked?: string;
  got?: string;
  /** The real change of the two numbers. */
  c: number;
  o: number;
  /** Lines of the adviser's list that this result changed, and how they were marked before. */
  checks?: { id: string; was: Mark }[];
  phone?: boolean;
  nobody?: boolean;
}

export interface LogEntry {
  day: number;
  title: string;
  who: string | null;
  got: string;
  c: number;
  o: number;
}

export interface DispatchState {
  /** The portrait the player chose. */
  face: string | null;
  day: number;
  phase: Phase;
  c: number;
  o: number;
  facts: Facts;
  /** Facts for this day only, and those that will hold tomorrow. */
  today: Facts;
  tomorrow: Facts;
  /** Who set a fact last. */
  by: Record<string, string>;
  /** Today's jobs, every job that was ever on a list, and those nobody went to yesterday. */
  jobs: string[];
  shown: string[];
  left: string[];
  sent: Record<string, string>;
  steps: Step[];
  step: number;
  paper: Headline[] | null;
  talk: number | null;
  stop: string | null;
  now: Moment | null;
  over: "c" | "o" | null;
  log: LogEntry[];
  /** Results seen so far, also from earlier games. */
  seen: string[];
}

// --- Conditions ---

export const holds = (when: When | undefined, facts: Facts): boolean =>
  !when ||
  Object.entries(when).every(([fact, value]) =>
    (Array.isArray(value) ? value : [value]).includes(facts[fact] ?? ""),
  );

const indexOfVariant = <T>(variants: Variants<T>, facts: Facts): number =>
  Array.isArray(variants) ? variants.findIndex((v) => holds(v.when, facts)) : 0;

export function pick<T>(variants: Variants<T>, facts: Facts): T | undefined {
  return Array.isArray(variants) ? variants[indexOfVariant(variants, facts)] : variants;
}

/**
 * What conditions can ask about: the facts of the game and of this day, and `day` itself. During
 * the visit `ready` says how much of the adviser's list was arranged: all, most or few.
 */
function known(pack: DispatchPack, s: DispatchState): Facts {
  const facts: Facts = { ...s.facts, ...s.today, day: String(s.day) };
  if (s.phase === "visit") {
    const done = ready(pack, s);
    const all = pack.checks.length;
    facts["ready"] = done === all ? "all" : done * 2 >= all ? "most" : "few";
  }
  return facts;
}

// --- Looking things up ---

export const dayOf = (pack: DispatchPack, day: number): Day | undefined =>
  pack.days.find((d) => d.day === day);
export const jobOf = (pack: DispatchPack, id: string): Job | undefined =>
  pack.jobs.find((j) => j.id === id);
const lastDay = (pack: DispatchPack) => Math.max(...pack.days.map((d) => d.day));

/** Everybody who can be sent today, the player last. */
export function onDuty(pack: DispatchPack, s: DispatchState): string[] {
  const day = dayOf(pack, s.day);
  return day ? [...day.team, ...(day.you ? [YOU] : [])] : [];
}

function capacity(pack: DispatchPack, s: DispatchState, who: string): number {
  const more = pack.capacities.find((c) => c.who === who && holds(c.when, known(pack, s)));
  return more?.jobs ?? 1;
}

const jobsWith = (s: DispatchState, who: string) => s.jobs.filter((id) => s.sent[id] === who);

/** Who still has time for a job today. */
export const free = (pack: DispatchPack, s: DispatchState): string[] =>
  onDuty(pack, s).filter((who) => jobsWith(s, who).length < capacity(pack, s, who));

// --- What the morning shows ---

export interface JobView extends Seen {
  id: string;
  place: string;
  title: string;
  text: string;
  skip: string;
  who: string | null;
  /** The player has no fit: what happens depends on the answer given there. */
  people: { id: string; fit: Fit | null; why: string; at: string | null }[];
}

export function jobView(pack: DispatchPack, s: DispatchState, id: string): JobView {
  const job = jobOf(pack, id)!;
  const words = s.left.includes(id) && job.again ? job.again : job;
  return {
    id,
    place: job.place,
    title: job.title,
    text: words.text,
    skip: words.skip,
    ...seenIn(job),
    who: s.sent[id] ?? null,
    people: onDuty(pack, s).map((who) => {
      const sending = who === YOU ? undefined : pick(job.who[who]!, known(pack, s));
      const busy = free(pack, s).includes(who) ? undefined : jobsWith(s, who)[0];
      return {
        id: who,
        fit: sending?.fit ?? null,
        why: sending?.why ?? "",
        at: busy && busy !== id ? busy : null,
      };
    }),
  };
}

/** The same choice seen from one person: every job of the day and how well it fits. */
export function personView(pack: DispatchPack, s: DispatchState, who: string) {
  return s.jobs.map((id) => {
    const view = jobView(pack, s, id);
    const entry = view.people.find((p) => p.id === who);
    return {
      job: id,
      title: view.title,
      fit: entry?.fit ?? null,
      why: entry?.why ?? "",
      here: view.who === who,
      taken: view.who && view.who !== who ? view.who : null,
    };
  });
}

// --- Starting ---

export function newGame(pack: DispatchPack, seen: string[] = []): DispatchState {
  return {
    face: null,
    day: 1,
    phase: "who",
    ...pack.start,
    facts: {},
    today: {},
    tomorrow: {},
    by: {},
    jobs: [],
    shown: [],
    left: [],
    sent: {},
    steps: [],
    step: 0,
    paper: null,
    talk: null,
    stop: null,
    now: null,
    over: null,
    log: [],
    seen,
  };
}

export const choose = (pack: DispatchPack, s: DispatchState, face: string): DispatchState =>
  s.phase === "who" && pack.faces.includes(face) ? { ...s, face, phase: "hello" } : s;

export const begin = (pack: DispatchPack, s: DispatchState): DispatchState =>
  s.phase === "hello" ? morning(pack, s, s.day) : s;

/** The jobs of a day: what comes back, what belongs to the day, and the pool to fill it up. */
function jobsFor(day: Day, pack: DispatchPack, s: DispatchState): string[] {
  const facts = known(pack, s);
  const there = (id: string) => holds(jobOf(pack, id)?.when, facts);
  // A job with a condition comes back until it is solved, others only if nobody went yesterday.
  const back = day.back
    .filter((id) => there(id) && (jobOf(pack, id)?.when || s.left.includes(id)))
    .slice(0, day.backMax);
  const unused = (id: string) => there(id) && !s.shown.includes(id);
  // The pool turns over: jobs of which the player has seen least, also in earlier games, first.
  const times = (id: string) => s.seen.filter((scene) => scene.startsWith(`${id}/`)).length;
  const pool = day.pool.filter(unused).sort((a, b) => times(a) - times(b));
  return [...back, ...day.fresh.filter(unused), ...pool].slice(0, day.slots);
}

function morning(pack: DispatchPack, before: DispatchState, number: number): DispatchState {
  const day = dayOf(pack, number)!;
  let s: DispatchState = {
    ...before,
    day: number,
    today: before.tomorrow,
    tomorrow: {},
    sent: {},
    steps: [],
    step: 0,
    talk: null,
    now: null,
    paper: null,
  };
  if (day.paper) {
    const facts = known(pack, s);
    const stories = [day.paper.main, ...day.paper.small].flatMap((v) => pick(v, facts) ?? []);
    for (const story of stories) s = apply(s, story, null).state;
    s = { ...s, paper: stories };
  }
  const jobs = jobsFor(day, pack, s);
  return {
    ...s,
    phase: day.paper ? "paper" : "town",
    jobs,
    shown: [...new Set([...s.shown, ...jobs])],
  };
}

export const openTown = (s: DispatchState): DispatchState =>
  s.phase === "paper" ? { ...s, phase: "town" } : s;

/**
 * Send somebody to a job. The same person again takes them back; somebody who has no time left
 * is taken away from their first job.
 */
export function send(
  pack: DispatchPack,
  s: DispatchState,
  job: string,
  who: string,
): DispatchState {
  if (s.phase !== "town" || !s.jobs.includes(job) || !onDuty(pack, s).includes(who)) return s;
  const sent = { ...s.sent };
  if (sent[job] === who) {
    delete sent[job];
    return { ...s, sent };
  }
  const busy = jobsWith(s, who);
  if (busy.length >= capacity(pack, s, who)) delete sent[busy[0]!];
  sent[job] = who;
  return { ...s, sent };
}

// --- The day ---

export function startDay(pack: DispatchPack, s: DispatchState): DispatchState {
  if (s.phase !== "town" || !Object.keys(s.sent).length) return s;
  const going = s.jobs.filter((id) => s.sent[id]);
  const steps: Step[] = going.map((job) => ({ kind: "job", job, who: s.sent[job]! }));
  const call = dayOf(pack, s.day)!.call;
  steps.splice(Math.min(call.after, going.length), 0, {
    kind: "call",
    away: going.some((id) => s.sent[id] === YOU),
  });
  for (const job of s.jobs) if (!s.sent[job]) steps.push({ kind: "job", job, who: null });
  return enter(pack, { ...s, phase: "steps", steps, left: [] }, 0);
}

const clamp = (value: number) => Math.min(NUMBER_MAX, Math.max(0, value));

/** Apply a result: numbers, facts, and who is behind them. */
function apply(
  s: DispatchState,
  effect: Partial<Effect>,
  who: string | null,
): { state: DispatchState; c: number; o: number } {
  const c = clamp(s.c + (effect.c ?? 0));
  const o = clamp(s.o + (effect.o ?? 0));
  const by = { ...s.by };
  for (const fact of Object.keys(effect.set ?? {})) {
    if (who) by[fact] = who;
    else delete by[fact];
  }
  return {
    state: {
      ...s,
      c,
      o,
      by,
      facts: { ...s.facts, ...effect.set },
      tomorrow: { ...s.tomorrow, ...effect.tomorrow },
    },
    c: c - s.c,
    o: o - s.o,
  };
}

const seenIn = ({ things, dark }: Seen): Seen => ({
  ...(things?.length ? { things } : {}),
  ...(dark === undefined ? {} : { dark }),
});

const saw = (s: DispatchState, id: string): DispatchState =>
  s.seen.includes(id) ? s : { ...s, seen: [...s.seen, id] };

/** Show a result and apply it. `who` is remembered as the one behind it. */
function show(
  pack: DispatchPack,
  s: DispatchState,
  moment: Omit<Moment, "c" | "o" | "got" | "checks">,
  effect: Effect & Seen,
  who: string | null,
): DispatchState {
  const done = apply(s, effect, who);
  const { waiting: _, ...rest } = moment;
  const checks = marks(pack, s).flatMap(({ id, text, mark: was }, i) =>
    marks(pack, done.state)[i]!.text === text ? [] : [{ id, was }],
  );
  const now: Moment = {
    ...rest,
    ...seenIn(effect),
    got: effect.got,
    c: done.c,
    o: done.o,
    ...(checks.length ? { checks } : {}),
  };
  return saw({ ...done.state, now }, moment.id);
}

/** What earlier choices add to a scene. Facts of the day are used up by it. */
function withExtras(
  pack: DispatchPack,
  s: DispatchState,
  job: Job,
  who: string,
  effect: Outcome,
): { state: DispatchState; effect: Outcome } {
  let state = s;
  let result = effect;
  for (const extra of pack.extras) {
    if (!holds(extra.when, known(pack, state))) continue;
    if ((extra.who && extra.who !== who) || (extra.place && extra.place !== job.place)) continue;
    result = {
      ...result,
      say: [...result.say, extra.say],
      c: (result.c ?? 0) + (extra.c ?? 0),
      o: (result.o ?? 0) + (extra.o ?? 0),
    };
    const today = { ...state.today };
    for (const fact of Object.keys(extra.when)) delete today[fact];
    state = { ...state, today };
  }
  return { state, effect: result };
}

/** The answers that can be given, with their place in the content. */
const options = (question: Question | { answers: Answer[] }, facts: Facts) =>
  question.answers.flatMap((a, index) => (holds(a.when, facts) ? [{ index, say: a.say }] : []));

function enter(pack: DispatchPack, before: DispatchState, index: number): DispatchState {
  const s = { ...before, step: index };
  const step = s.steps[index]!;
  const facts = known(pack, s);
  if (step.kind === "call") {
    const call = dayOf(pack, s.day)!.call;
    const base = {
      id: `call/${s.day}`,
      title: "The phone rings",
      place: "embassy",
      phone: true,
      ...seenIn(call),
    };
    const away = step.away ? call.away : undefined;
    const outcome = away?.outcomes.findIndex((v) => holds(v.when, facts)) ?? -1;
    if (away && outcome >= 0) {
      const result = away.outcomes[outcome]!;
      const moment = {
        ...base,
        id: `${base.id}/away/${outcome}`,
        faces: [away.who, call.from],
        lines: result.say,
      };
      return show(pack, s, moment, result, away.who);
    }
    const lines = [...(away ? [away.late] : []), pick(call.ask, facts)!.text];
    const waiting = options(call, facts);
    return { ...s, now: { ...base, faces: [call.from], lines, waiting, c: 0, o: 0 } };
  }
  const job = jobOf(pack, step.job)!;
  const base = { title: job.title, place: job.place, ...seenIn(job) };
  const met = (host = job.host) => (host ? [host] : []);
  if (!step.who) {
    const variant = indexOfVariant(job.left, facts);
    const outcome = pick(job.left, facts)!;
    const moment = {
      ...base,
      id: `${job.id}/left/${variant}`,
      faces: met(outcome.host),
      lines: outcome.say,
      nobody: true,
    };
    return logged(
      show(pack, { ...s, left: [...s.left, job.id] }, moment, outcome, null),
      job.title,
      null,
    );
  }
  if (step.who === YOU) {
    const faces = [YOU, ...met()];
    const lines = [pick(job.you!.ask, facts)!.text];
    const waiting = options(job.you!, facts);
    return { ...s, now: { ...base, id: `${job.id}/you`, faces, lines, waiting, c: 0, o: 0 } };
  }
  const variants = job.who[step.who]!;
  const variant = indexOfVariant(variants, facts);
  const { state, effect } = withExtras(pack, s, job, step.who, pick(variants, facts)!);
  const moment = {
    ...base,
    id: `${job.id}/${step.who}/${variant}`,
    faces: [step.who, ...met(effect.host)],
    lines: effect.say,
  };
  return logged(show(pack, state, moment, effect, step.who), job.title, step.who);
}

function logged(s: DispatchState, title: string, who: string | null): DispatchState {
  const { got = "", c, o } = s.now!;
  return { ...s, log: [...s.log, { day: s.day, title, who, got, c, o }] };
}

/** Whose question is open, and who is behind the answer. */
function openQuestion(pack: DispatchPack, s: DispatchState): { answers: Answer[] } | undefined {
  if (s.phase === "talk") return dayOf(pack, s.day)?.evening[s.talk ?? -1];
  if (s.phase === "visit") return pack.visit.find((stop) => stop.id === s.stop)?.question;
  const step = s.steps[s.step];
  if (s.phase !== "steps" || !step) return undefined;
  return step.kind === "call" ? dayOf(pack, s.day)?.call : jobOf(pack, step.job)?.you;
}

export function answer(pack: DispatchPack, s: DispatchState, index: number): DispatchState {
  if (!s.now?.waiting?.some((a) => a.index === index)) return s;
  const reply = openQuestion(pack, s)?.answers[index];
  if (!reply) return s;
  const step = s.steps[s.step];
  const job = s.phase === "steps" && step?.kind === "job" ? jobOf(pack, step.job) : undefined;
  const plain = { ...reply, say: [reply.then] };
  const { state, effect } = job
    ? withExtras(pack, s, job, YOU, plain)
    : { state: s, effect: plain };
  const moment = {
    ...s.now,
    id: `${s.now.id}/${index}`,
    picked: reply.say,
    lines: effect.say,
  };
  // In the evening the colleague acts, not the player.
  const talk = s.phase === "talk" ? dayOf(pack, s.day)?.evening[s.talk ?? -1] : undefined;
  const done = show(pack, state, moment, effect, talk?.who ?? YOU);
  return job ? logged(done, job.title, YOU) : done;
}

/** Talk to one of the people who are waiting in the evening. */
export function talkTo(pack: DispatchPack, s: DispatchState, index: number): DispatchState {
  const talk = dayOf(pack, s.day)?.evening[index];
  if (s.phase !== "evening" || !talk) return s;
  const now: Moment = {
    id: `talk/${s.day}/${index}`,
    title: pack.people[talk.who]?.name ?? talk.who,
    place: "embassy",
    faces: [talk.who],
    ...seenIn({ dark: true, ...talk }),
    lines: talk.say,
    waiting: options(talk, known(pack, s)),
    c: 0,
    o: 0,
  };
  return { ...s, phase: "talk", talk: index, now };
}

/** The first stop of the visit, from `from` on, that has something to show. */
function visit(pack: DispatchPack, before: DispatchState, from: number): DispatchState {
  const s = { ...before, phase: "visit" as const };
  const facts = known(pack, s);
  for (let i = from; i < pack.visit.length; i++) {
    const stop = pack.visit[i]!;
    const lines = holds(stop.when, facts)
      ? stop.lines.flatMap((group) => group.find((line) => holds(line.when, facts)) ?? [])
      : [];
    if (!lines.length) continue;
    return enterStop(pack, { ...s, stop: stop.id }, stop, lines);
  }
  return { ...s, phase: "end", now: null };
}

function enterStop(
  pack: DispatchPack,
  s: DispatchState,
  stop: Stop,
  lines: Stop["lines"][number],
): DispatchState {
  const sum = (key: "c" | "o") => lines.reduce((total, line) => total + (line[key] ?? 0), 0);
  const done = apply(s, { c: sum("c"), o: sum("o") }, null);
  const faces = [...new Set([stop.face, ...lines.flatMap((line) => line.face ?? [])])].slice(0, 2);
  const now: Moment = {
    id: `visit/${stop.id}`,
    title: stop.title,
    place: stop.place,
    faces,
    ...seenIn({ things: [...new Set(lines.flatMap((line) => line.things ?? []))] }),
    ...(lines.some((line) => line.dark) ? { dark: true } : {}),
    lines: lines.map((line) => line.text),
    c: done.c,
    o: done.o,
  };
  if (stop.question) {
    const facts = known(pack, s);
    now.lines = [...now.lines, pick(stop.question.ask, facts)!.text];
    now.waiting = options(stop.question, facts);
  }
  return { ...done.state, now };
}

/** The Next button. It does nothing while a question is open. */
export function next(pack: DispatchPack, s: DispatchState): DispatchState {
  if (s.now?.waiting) return s;
  const over = s.o <= 0 ? "o" : s.c <= 0 ? "c" : null;
  if (over && s.phase !== "end") return { ...s, phase: "end", over, now: null };
  if (s.phase === "steps") {
    if (s.step + 1 < s.steps.length) return enter(pack, s, s.step + 1);
    const day = dayOf(pack, s.day)!;
    return day.evening.length ? { ...s, phase: "evening", now: null } : visit(pack, s, 0);
  }
  if (s.phase === "talk")
    return s.day < lastDay(pack) ? morning(pack, s, s.day + 1) : visit(pack, s, 0);
  if (s.phase === "visit") {
    const at = pack.visit.findIndex((stop) => stop.id === s.stop);
    return visit(pack, s, at + 1);
  }
  return s;
}

// --- The adviser's list and her verdict ---

export function marks(pack: DispatchPack, s: DispatchState) {
  return pack.checks.map((check) => {
    const state = check.states[s.facts[check.fact] ?? ""] ?? check.states[""]!;
    return { id: check.id, label: check.label, ...state, by: s.by[check.fact] ?? null };
  });
}

/** How many things on the list are really arranged. */
export const ready = (pack: DispatchPack, s: DispatchState): number =>
  marks(pack, s).filter((m) => m.mark === "ok").length;

export function verdict(pack: DispatchPack, s: DispatchState): Verdict {
  const done = ready(pack, s);
  return pack.verdicts.find((v) => done >= (v.good ?? 0)) ?? pack.verdicts.at(-1)!;
}

/** Every result that can be seen, by the ids in `seen`. */
export function scenes(pack: DispatchPack): string[] {
  const each = (list: unknown, id: string) =>
    Array.from({ length: Array.isArray(list) ? list.length : 1 }, (_, i) => `${id}/${i}`);
  return [
    ...pack.jobs.flatMap((job) => [
      ...Object.entries(job.who).flatMap(([who, sending]) => each(sending, `${job.id}/${who}`)),
      ...(job.you ? each(job.you.answers, `${job.id}/${YOU}`) : []),
      ...each(job.left, `${job.id}/left`),
    ]),
    ...pack.days.flatMap(({ day, call, evening }) => [
      ...each(call.answers, `call/${day}`),
      ...(call.away ? each(call.away.outcomes, `call/${day}/away`) : []),
      ...evening.flatMap((talk, i) => each(talk.answers, `talk/${day}/${i}`)),
    ]),
    ...pack.visit.flatMap((stop) =>
      stop.question ? each(stop.question.answers, `visit/${stop.id}`) : [],
    ),
  ];
}
