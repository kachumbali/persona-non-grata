import type {
  Answer,
  Contact,
  Day,
  DispatchPack,
  Effect,
  Facts,
  Fax,
  Fit,
  Headline,
  Job,
  Mark,
  Meeting,
  Memory,
  Outcome,
  Question,
  Seen,
  Stop,
  Turn,
  Variants,
  Verdict,
  VisitLine,
  When,
} from "./types";

/**
 * The rules of "send people to jobs". Everything here is a pure function of the content and the
 * saved state: no randomness, no clock. See docs/work-packages/N-01-send-people.md and
 * N-02-fax-visits-memory.md.
 */

/** The player among the people of the game. */
export const YOU = "you";
export const NUMBER_MAX = 10;

export type Phase =
  | "who"
  | "hello"
  | "paper"
  | "fax"
  /** The team is sent to jobs. */
  | "town"
  /** The player decides where to go in person. */
  | "you"
  | "steps"
  | "evening"
  | "talk"
  | "visit"
  | "end";

/** Where the player goes in person: to a job that nobody else does, or to somebody in the city. */
export interface Trip {
  kind: "job" | "person";
  id: string;
}

export type Step =
  | { kind: "job"; job: string; who: string | null }
  | { kind: "meet"; who: string; meeting: string }
  | { kind: "call"; away: boolean };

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
  /** A fax: the paper itself. The lines then say what came of the answer. */
  fax?: { from: string; text: string; secret?: boolean };
  lines: string[];
  /** Who says each of the lines, where several people speak. An empty string: nobody. */
  voices?: string[];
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
  /** Who will remember this, and whether they like the player more or less for it. */
  memory?: { who: string; likes: number };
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
  /** Which colleague does which job today, and where the player goes, in this order. */
  sent: Record<string, string>;
  trips: Trip[];
  steps: Step[];
  step: number;
  /** What the people in the city remember, and the meetings that have taken place. */
  memories: (Memory & { day: number })[];
  met: string[];
  /** The answers given so far in a conversation that goes on. */
  path: number[];
  paper: Headline[] | null;
  /** Which paper of the fax machine lies on the desk. */
  fax: number | null;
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
 * What conditions can ask about: the facts of the game and of this day, `day` itself, and as
 * `mood.<person>` how somebody in the city feels about the player. During the visit `ready` says
 * how much of the adviser's list was arranged: all, most or few.
 */
export function known(pack: DispatchPack, s: DispatchState): Facts {
  const facts: Facts = { ...s.facts, ...s.today, day: String(s.day) };
  for (const { who } of pack.contacts) facts[`mood.${who}`] = mood(s, who);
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
const contactOf = (pack: DispatchPack, who: string): Contact | undefined =>
  pack.contacts.find((contact) => contact.who === who);
const lastDay = (pack: DispatchPack) => Math.max(...pack.days.map((d) => d.day));

/** Everybody who can be sent today. */
export const onDuty = (pack: DispatchPack, s: DispatchState): string[] =>
  dayOf(pack, s.day)?.team ?? [];

export function capacity(pack: DispatchPack, s: DispatchState, who: string): number {
  const more = pack.capacities.find((c) => c.who === who && holds(c.when, known(pack, s)));
  return more?.jobs ?? 1;
}

const jobsWith = (s: DispatchState, who: string) => s.jobs.filter((id) => s.sent[id] === who);

/** Who still has time for a job today. */
export const free = (pack: DispatchPack, s: DispatchState): string[] =>
  onDuty(pack, s).filter((who) => jobsWith(s, who).length < capacity(pack, s, who));

// --- What people remember ---

export const memoriesOf = (s: DispatchState, who: string) =>
  s.memories.filter((memory) => memory.who === who);

const likes = (s: DispatchState, who: string): number =>
  memoriesOf(s, who).reduce((sum, memory) => sum + (memory.likes ?? 0), 0);

/** How somebody in the city feels about the player: good, bad, or nothing special. */
export function mood(s: DispatchState, who: string): "good" | "bad" | "" {
  const sum = likes(s, who);
  return sum > 0 ? "good" : sum < 0 ? "bad" : "";
}

/** What a visit to this person would bring today. */
export const meetingWith = (
  pack: DispatchPack,
  s: DispatchState,
  who: string,
): Meeting | undefined =>
  contactOf(pack, who)?.meetings.find(
    (meeting) => !s.met.includes(meeting.id) && holds(meeting.when, known(pack, s)),
  );

// --- What the morning shows ---

export interface JobView extends Seen {
  id: string;
  place: string;
  title: string;
  text: string;
  skip: string;
  who: string | null;
  people: { id: string; fit: Fit; why: string; at: string | null }[];
}

const tripTo = (s: DispatchState, kind: Trip["kind"], id: string): number =>
  s.trips.findIndex((trip) => trip.kind === kind && trip.id === id);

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
    who: s.sent[id] ?? (tripTo(s, "job", id) >= 0 ? YOU : null),
    people: onDuty(pack, s).map((who) => {
      const { fit, why } = pick(job.who[who]!, known(pack, s))!;
      const busy = free(pack, s).includes(who) ? undefined : jobsWith(s, who)[0];
      return { id: who, fit, why, at: busy && busy !== id ? busy : null };
    }),
  };
}

/** The same choice seen from one person: every job of the day and how well it fits. */
export function personView(pack: DispatchPack, s: DispatchState, who: string) {
  return s.jobs.map((id) => {
    const view = jobView(pack, s, id);
    const { fit, why } = view.people.find((p) => p.id === who)!;
    return {
      job: id,
      title: view.title,
      fit,
      why,
      here: view.who === who,
      taken: view.who && view.who !== who ? view.who : null,
    };
  });
}

/** A place where the player could go in person today. */
export interface Destination extends Trip {
  /** Who is met there. */
  who: string | null;
  place: string;
  /** 1 or 2 when the player goes there as the first or second thing, else 0. */
  turn: number;
  /** The colleague who sees this person today, so that the player cannot. */
  taken: string | null;
  /** The person has no time for the player. */
  closed: boolean;
}

/** The jobs nobody does, and the people in the city who are not met at one of these jobs. */
export function destinations(pack: DispatchPack, s: DispatchState): Destination[] {
  const host = (id: string) => jobOf(pack, id)?.host ?? null;
  const open = s.jobs.filter((id) => !s.sent[id]);
  const people = pack.contacts.filter(({ who }) => !open.some((id) => host(id) === who));
  return [
    ...open.map((id) => ({
      kind: "job" as const,
      id,
      who: host(id),
      place: jobOf(pack, id)!.place,
      turn: tripTo(s, "job", id) + 1,
      taken: null,
      closed: false,
    })),
    ...people.map(({ who, place }) => ({
      kind: "person" as const,
      id: who,
      who,
      place,
      turn: tripTo(s, "person", who) + 1,
      taken: s.sent[s.jobs.find((id) => host(id) === who) ?? ""] ?? null,
      closed: !meetingWith(pack, s, who),
    })),
  ];
}

const reachable = (pack: DispatchPack, s: DispatchState, trip: Trip): Destination | undefined =>
  destinations(pack, s).find(
    (d) => d.kind === trip.kind && d.id === trip.id && !d.taken && !d.closed,
  );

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
    trips: [],
    steps: [],
    step: 0,
    memories: [],
    met: [],
    path: [],
    paper: null,
    fax: null,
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
export function jobsFor(day: Day, pack: DispatchPack, s: DispatchState): string[] {
  const facts = known(pack, s);
  const there = (id: string) => holds(jobOf(pack, id)?.when, facts);
  // A job with a condition comes back until it is solved, others only if nobody went yesterday.
  const back = day.back
    .filter((id) => there(id) && (jobOf(pack, id)?.when || s.left.includes(id)))
    .slice(0, day.backMax);
  const unused = (id: string) => there(id) && !s.shown.includes(id);
  // The pool turns over: jobs of which the player has seen least, also in earlier games, first.
  const all = scenes(pack);
  const times = (id: string) => {
    const own = all.filter((scene) => scene.startsWith(`${id}/`));
    return own.filter((scene) => s.seen.includes(scene)).length / own.length;
  };
  const pool = day.pool.filter(unused).sort((a, b) => times(a) - times(b));
  return [...back, ...day.fresh.filter(unused), ...pool].slice(0, day.slots);
}

/** A new day begins: yesterday's plans are gone, and the newspaper has its effect. */
export function wake(pack: DispatchPack, before: DispatchState, number: number): DispatchState {
  const { paper } = dayOf(pack, number)!;
  let s: DispatchState = {
    ...before,
    day: number,
    today: before.tomorrow,
    tomorrow: {},
    jobs: [],
    sent: {},
    trips: [],
    steps: [],
    step: 0,
    talk: null,
    now: null,
    paper: null,
  };
  if (!paper) return s;
  const facts = known(pack, s);
  const stories = [paper.main, ...paper.small].flatMap((v) => pick(v, facts) ?? []);
  for (const story of stories) s = apply(s, story, null).state;
  return { ...s, paper: stories };
}

function morning(pack: DispatchPack, before: DispatchState, number: number): DispatchState {
  const s = wake(pack, before, number);
  return s.paper ? { ...s, phase: "paper" } : desk(pack, s, 0);
}

/** One paper of the fax machine on the desk, or null when none of its variants holds. */
export function layFax(pack: DispatchPack, s: DispatchState, index: number): DispatchState | null {
  const variants = dayOf(pack, s.day)?.faxes[index];
  if (!variants) return null;
  const facts = known(pack, s);
  const fax = pick(variants, facts);
  if (!fax) return null;
  const { from: sender, subject, text, secret, answers } = fax;
  const now: Moment = {
    id: `fax/${s.day}/${index}/${indexOfVariant(variants, facts)}`,
    title: subject,
    place: "embassy",
    faces: [],
    ...seenIn(fax),
    fax: { from: sender, text, ...(secret ? { secret } : {}) },
    lines: [],
    ...(answers ? { waiting: options({ answers }, facts) } : {}),
    c: 0,
    o: 0,
  };
  return { ...s, phase: "fax", fax: index, path: [], now };
}

/** The next paper of the fax machine, from `from` on. After the last one the town opens. */
function desk(pack: DispatchPack, before: DispatchState, from: number): DispatchState {
  for (let i = from; i < dayOf(pack, before.day)!.faxes.length; i++) {
    const laid = layFax(pack, before, i);
    if (laid) return laid;
  }
  const s: DispatchState = { ...before, phase: "town", fax: null, now: null };
  const jobs = jobsFor(dayOf(pack, s.day)!, pack, s);
  return { ...s, jobs, shown: [...new Set([...s.shown, ...jobs])] };
}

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
  const back = sent[job] === who;
  const busy = jobsWith(s, who);
  if (back) delete sent[job];
  else {
    if (busy.length >= capacity(pack, s, who)) delete sent[busy[0]!];
    sent[job] = who;
  }
  // Where a colleague goes now, the player does not go as well.
  const now = { ...s, sent };
  return { ...now, trips: now.trips.filter((trip) => reachable(pack, now, trip)) };
}

/** From the team to the player's own way, and back. */
export const toYou = (pack: DispatchPack, s: DispatchState): DispatchState =>
  s.phase === "town" && Object.keys(s.sent).length && dayOf(pack, s.day)!.you
    ? { ...s, phase: "you" }
    : s;
export const toTeam = (s: DispatchState): DispatchState =>
  s.phase === "you" ? { ...s, phase: "town" } : s;

/**
 * The player goes somewhere in person. The same place again takes this back; when there is no
 * time left, the choice made first makes room.
 */
export function go(pack: DispatchPack, s: DispatchState, trip: Trip): DispatchState {
  const there = reachable(pack, s, trip);
  if (s.phase !== "you" || !there) return s;
  if (there.turn) return { ...s, trips: s.trips.filter((_, i) => i !== there.turn - 1) };
  const trips = [...s.trips, { kind: there.kind, id: there.id }];
  return { ...s, trips: trips.slice(-dayOf(pack, s.day)!.you) };
}

// --- The day ---

export function startDay(pack: DispatchPack, s: DispatchState): DispatchState {
  const going = s.jobs.filter((id) => s.sent[id]);
  if (!["town", "you"].includes(s.phase) || !(going.length + s.trips.length)) return s;
  const own = s.trips.map(({ kind, id }): Step =>
    kind === "job"
      ? { kind, job: id, who: YOU }
      : { kind: "meet", who: id, meeting: meetingWith(pack, s, id)!.id },
  );
  // What the player does takes turns with the results of the team.
  const steps = going.flatMap((job): Step[] => [
    { kind: "job", job, who: s.sent[job]! },
    ...own.splice(0, 1),
  ]);
  steps.push(...own);
  const { call, you } = dayOf(pack, s.day)!;
  const away = you > 0 && s.trips.length >= you;
  if (call) steps.splice(Math.min(call.after, steps.length), 0, { kind: "call", away });
  for (const job of s.jobs)
    if (!s.sent[job] && tripTo(s, "job", job) < 0) steps.push({ kind: "job", job, who: null });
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
      memories: effect.memory ? [...s.memories, { day: s.day, ...effect.memory }] : s.memories,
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
  const { memory } = effect;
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
    ...(memory ? { memory: { who: memory.who, likes: memory.likes ?? 0 } } : {}),
  };
  return saw({ ...done.state, path: [], now }, moment.id);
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
const options = (question: Pick<Question, "answers">, facts: Facts) =>
  question.answers.flatMap((a, index) => (holds(a.when, facts) ? [{ index, say: a.say }] : []));

const asked = (question: Question, facts: Facts): string[] =>
  [pick(question.ask, facts)!.text].flat();

/** Play a single step by itself, as the full game does: src/game/team.ts. */
export const playStep = (pack: DispatchPack, s: DispatchState, step: Step): DispatchState =>
  enter(pack, { ...s, phase: "steps", steps: [step] }, 0);

function enter(pack: DispatchPack, before: DispatchState, index: number): DispatchState {
  const s = { ...before, step: index, path: [] };
  const step = s.steps[index]!;
  const facts = known(pack, s);
  if (step.kind === "meet") {
    const meeting = meetingOf(pack, step)!;
    const now: Moment = {
      id: `meet/${meeting.id}`,
      title: pack.people[step.who]!.name,
      place: contactOf(pack, step.who)!.place,
      faces: [YOU, step.who],
      ...seenIn(meeting),
      lines: asked(meeting, facts),
      waiting: options(meeting, facts),
      c: 0,
      o: 0,
    };
    return { ...s, met: [...s.met, meeting.id], now };
  }
  if (step.kind === "call") {
    const call = dayOf(pack, s.day)!.call!;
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
    const lines = [...(away ? [away.late] : []), ...asked(call, facts)];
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
    const lines = asked(job.you!, facts);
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

const meetingOf = (pack: DispatchPack, step: Extract<Step, { kind: "meet" }>) =>
  contactOf(pack, step.who)?.meetings.find((meeting) => meeting.id === step.meeting);

const withAnswers = (fax: Fax | undefined): Pick<Question, "answers"> | undefined =>
  fax?.answers && { answers: fax.answers };

/** The question the player has to answer now. */
function openQuestion(pack: DispatchPack, s: DispatchState): Pick<Question, "answers"> | undefined {
  const day = dayOf(pack, s.day);
  const step = s.steps[s.step];
  const first = () => {
    if (s.phase === "fax") return withAnswers(pick(day!.faxes[s.fax!]!, known(pack, s)));
    if (s.phase === "talk") return day?.evening[s.talk ?? -1];
    if (s.phase === "visit") return pack.visit.find((stop) => stop.id === s.stop)?.question;
    if (s.phase !== "steps" || !step) return undefined;
    if (step.kind === "meet") return meetingOf(pack, step);
    return step.kind === "call" ? day?.call : jobOf(pack, step.job)?.you;
  };
  return s.path.reduce<Pick<Question, "answers"> | undefined>(
    (question, index) => (question?.answers[index] as Turn | undefined)?.more,
    first(),
  );
}

export function answer(pack: DispatchPack, s: DispatchState, index: number): DispatchState {
  if (!s.now?.waiting?.some((a) => a.index === index)) return s;
  const reply = openQuestion(pack, s)?.answers[index];
  if (!reply) return s;
  const said = { ...s.now, id: `${s.now.id}/${index}`, picked: reply.say };
  if ("more" in reply) {
    const facts = known(pack, s);
    const lines = [reply.then, ...asked(reply.more, facts)];
    const now = { ...said, ...seenIn(reply), lines, waiting: options(reply.more, facts) };
    return { ...s, path: [...s.path, index], now };
  }
  const step = s.phase === "steps" ? s.steps[s.step] : undefined;
  const job = step?.kind === "job" ? jobOf(pack, step.job) : undefined;
  const plain = { ...reply, say: [reply.then] };
  const { state, effect } = job
    ? withExtras(pack, s, job, YOU, plain)
    : { state: s, effect: plain };
  // In the evening and on a visit it is the other one who acts, not the player.
  const talk = s.phase === "talk" ? dayOf(pack, s.day)?.evening[s.talk ?? -1] : undefined;
  const other = talk?.who ?? (step?.kind === "meet" ? step.who : YOU);
  const done = show(pack, state, { ...said, lines: effect.say }, effect, other);
  if (job) return logged(done, job.title, YOU);
  return step?.kind === "meet" ? logged(done, `Visit ${said.title}`, YOU) : done;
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
  return { ...s, phase: "talk", talk: index, path: [], now };
}

/** The first stop of the visit, from `from` on, that has something to show. */
export function visit(pack: DispatchPack, before: DispatchState, from: number): DispatchState {
  const s = { ...before, phase: "visit" as const };
  const facts = known(pack, s);
  for (let i = from; i < pack.visit.length; i++) {
    const stop = pack.visit[i]!;
    const lines = holds(stop.when, facts)
      ? stop.lines.flatMap((group) => group.find((line) => holds(line.when, facts)) ?? [])
      : [];
    if (!lines.length) continue;
    return enterStop(pack, { ...s, stop: stop.id, path: [] }, stop, lines);
  }
  return { ...s, phase: "end", now: null };
}

/** What people from the city tell about the player: those with the strongest feelings first. */
function tales(
  pack: DispatchPack,
  s: DispatchState,
  { max, nobody }: NonNullable<Stop["tales"]>,
): Stop["lines"][number] {
  const told = pack.contacts
    .flatMap(({ who }) =>
      memoriesOf(s, who)
        .filter((memory) => memory.tells)
        .slice(-1),
    )
    .sort((a, b) => Math.abs(likes(s, b.who)) - Math.abs(likes(s, a.who)) || b.day - a.day)
    .slice(0, max)
    .map(({ who, tells }) => ({ ...tells!, face: who }));
  return told.length ? told : [nobody];
}

function enterStop(
  pack: DispatchPack,
  s: DispatchState,
  stop: Stop,
  first: Stop["lines"][number],
): DispatchState {
  const lines = stop.tales ? [...first, ...tales(pack, s, stop.tales)] : first;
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
    ...(stop.tales ? { voices: lines.map((line) => line.face ?? "") } : {}),
    c: done.c,
    o: done.o,
  };
  if (stop.question) {
    const facts = known(pack, s);
    now.lines = [...now.lines, ...asked(stop.question, facts)];
    now.waiting = options(stop.question, facts);
  }
  return { ...done.state, now };
}

/** The Next button. It does nothing while a question is open. */
export function next(pack: DispatchPack, s: DispatchState): DispatchState {
  if (s.now?.waiting) return s;
  const over = s.o <= 0 ? "o" : s.c <= 0 ? "c" : null;
  if (over && s.phase !== "end") return { ...s, phase: "end", over, now: null };
  if (s.phase === "paper") return desk(pack, s, 0);
  if (s.phase === "fax") return desk(pack, s, s.fax! + 1);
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
  /** Every way a conversation can end. */
  const ends = (answers: (Answer | Turn)[], id: string): string[] =>
    answers.flatMap((a, i) => ("more" in a ? ends(a.more.answers, `${id}/${i}`) : `${id}/${i}`));
  return [
    ...pack.jobs.flatMap((job) => [
      ...Object.entries(job.who).flatMap(([who, sending]) => each(sending, `${job.id}/${who}`)),
      ...(job.you ? ends(job.you.answers, `${job.id}/${YOU}`) : []),
      ...each(job.left, `${job.id}/left`),
    ]),
    ...pack.contacts.flatMap(({ meetings }) =>
      meetings.flatMap((meeting) => ends(meeting.answers, `meet/${meeting.id}`)),
    ),
    ...pack.days.flatMap(({ day, faxes, call, evening }) => [
      ...faxes.flatMap((slot, i) =>
        [slot].flat().flatMap((fax, v) => ends(fax.answers ?? [], `fax/${day}/${i}/${v}`)),
      ),
      ...ends(call?.answers ?? [], `call/${day}`),
      ...(call?.away ? each(call.away.outcomes, `call/${day}/away`) : []),
      ...evening.flatMap((talk, i) => ends(talk.answers, `talk/${day}/${i}`)),
    ]),
    ...pack.visit.flatMap((stop) =>
      stop.question ? ends(stop.question.answers, `visit/${stop.id}`) : [],
    ),
  ];
}
