/**
 * The team's jobs inside the full game: who goes where in which part of the day, the results as
 * scenes, the faxes that want an answer, and the people in the city who remember. Pure functions
 * around the rules in src/game/dispatch. The store turns the results into meters and Diplo-Points.
 * See docs/work-packages/N-03-jobs-in-the-full-game.md.
 */
import { activeChapter } from "./chapters";
import {
  answer,
  capacity,
  dayOf,
  holds,
  jobOf,
  jobsFor,
  jobView,
  known,
  layFax,
  marks,
  meetingWith,
  newGame,
  next,
  pick,
  playStep,
  ready,
  talkTo,
  verdict,
  visit,
  wake,
  YOU,
  type DispatchState,
  type JobView,
  type Step,
} from "./dispatch/rules";
import { readGame } from "./dispatch/saved";
import type { Day, DispatchPack, Fit } from "./dispatch/types";
import { peopleAt } from "./presence";

/** One step of a job's result is worth so many points of the HQ or Host meter. */
export const PULL = 3;
/** What it costs in Diplo-Points. Reading is free. */
export const JOB_DP = 2;
export const VISIT_DP = 1;
export const TALK_DP = 1;
export const FAX_DP = 1;
export const CABLE_DP = 1;
/** Capital notices an unanswered fax, in points of the HQ meter. */
export const LAPSED_FAX = -2;

const AFTERNOON = 2;
const EVENING = 3;
/** The adviser visits on the evening of this day. */
export const ADVISER_DAY = 3;
/** On every scene the two numbers start in the middle, so that no result is cut off. */
const MIDDLE = 5;

export interface Team {
  /** The state of the rules in src/game/dispatch; `now` is the open scene. */
  play: DispatchState;
  /** Scenes that wait for the one before. */
  queue: (Step | { kind: "visit" })[];
  /** Today's jobs that have a result. */
  done: string[];
  /** The last day on which the morning meeting was held. */
  met: number;
  /** Faxes answered today, by their place in the content. */
  answered: number[];
  /** People visited today, and whether somebody was talked to this evening. */
  visited: string[];
  talked: boolean;
}

/** The content for the full game: its own names for the meters, and days after the visit. */
export function teamPack(): DispatchPack {
  const { dispatch: pack, manifest } = activeChapter();
  if (!pack) throw new Error(`Chapter ${manifest.id} has no jobs for the team`);
  const last = pack.days.at(-1)!;
  // After the adviser has gone, the jobs that have nothing to do with her go on.
  const later = Array.from({ length: manifest.days - last.day }, (_, i): Day => ({
    day: last.day + 1 + i,
    note: "",
    team: last.team,
    you: 1,
    faxes: [],
    slots: 2,
    back: [],
    backMax: 0,
    fresh: [],
    pool: ["logos", "tourist", "cat", "eu"],
    evening: [],
  }));
  return {
    ...pack,
    numbers: {
      c: { ...pack.numbers.c, name: "HQ" },
      o: { ...pack.numbers.o, name: "Host" },
    },
    days: [...pack.days, ...later],
  };
}

const centred = (play: DispatchState): DispatchState => ({ ...play, c: MIDDLE, o: MIDDLE });
const idle = (play: DispatchState): DispatchState => ({
  ...centred(play),
  phase: "town",
  now: null,
  steps: [],
  step: 0,
  path: [],
});

function openDay(pack: DispatchPack, play: DispatchState, day: number): Team {
  const woken = wake(pack, centred(play), day);
  const jobs = jobsFor(dayOf(pack, day)!, pack, woken);
  return {
    play: { ...idle(woken), jobs, shown: [...new Set([...woken.shown, ...jobs])] },
    queue: [],
    done: [],
    met: 0,
    answered: [],
    visited: [],
    talked: false,
  };
}

/** The first morning. `face` is the portrait of the player. */
export const newTeam = (pack: DispatchPack, face: string): Team =>
  openDay(pack, { ...newGame(pack), face }, 1);

// --- The jobs of the day ---

export const untilOf = (pack: DispatchPack, id: string): number =>
  jobOf(pack, id)?.until ?? AFTERNOON;

export interface TeamJob extends JobView {
  /** The last part of the day in which somebody can go. */
  until: number;
  state: "open" | "done";
  /** The line of the adviser's list this job is about, while she has not come yet. */
  check?: string | undefined;
}

/** What of the adviser's list a job can change. */
function checkOf(pack: DispatchPack, id: string): string | undefined {
  const job = jobOf(pack, id)!;
  const facts = new Set(
    Object.values(job.who).flatMap((v) => [v].flat().flatMap((s) => Object.keys(s.set ?? {}))),
  );
  return pack.checks.find((check) => facts.has(check.fact))?.label;
}

export const jobs = (pack: DispatchPack, team: Team): TeamJob[] =>
  team.play.jobs.map((id) => {
    const check = team.play.day <= ADVISER_DAY ? checkOf(pack, id) : undefined;
    return {
      ...jobView(pack, team.play, id),
      until: untilOf(pack, id),
      state: team.done.includes(id) ? "done" : "open",
      ...(check ? { check } : {}),
    };
  });

/** Jobs somebody can still be sent to. */
export const openJobs = (pack: DispatchPack, team: Team, block: number): TeamJob[] =>
  jobs(pack, team).filter((job) => job.state === "open" && job.until >= block);

/** Where the full game shows a place of the jobs; null for places the player only drives to. */
export function locationOf(place: string): string | null {
  const id = PLACES[place] ?? place;
  return activeChapter().campaign.locations.some((l) => l.id === id) ? id : null;
}
const PLACES: Record<string, string> = {
  press: "pressclub",
  street: "embassy",
  dining: "embassy",
};

/** Colleagues who have left the building for a job. */
export const outside = (pack: DispatchPack, team: Team | null): string[] =>
  team
    ? underWay(team).flatMap(({ job, who }) =>
        locationOf(jobOf(pack, job)!.place) === activeChapter().manifest.officeLocation ? [] : who,
      )
    : [];

/** Somebody in the city, by the portrait that both casts use. */
export function characterOf(person: string): string | undefined {
  const { dispatch, campaign } = activeChapter();
  const portrait = dispatch?.people[person]?.portrait;
  return campaign.characters.find((c) => c.portrait === portrait)?.id;
}

/** Who can be met at the player's place now: whoever is on a job elsewhere cannot. */
export function peopleHere(g: { location: string; block: number; team: Team | null }) {
  const people = peopleAt(g.location, g.block);
  if (!g.team) return people;
  const gone = outside(teamPack(), g.team).map(characterOf);
  return people.filter((person) => !gone.includes(person.id));
}

const dutyOf = (pack: DispatchPack, team: Team) => dayOf(pack, team.play.day)?.team ?? [];
const jobsOf = (team: Team, who: string) =>
  team.play.jobs.filter((id) => team.play.sent[id] === who);
const doneBy = (team: Team, who: string) =>
  jobsOf(team, who).filter((id) => team.done.includes(id)).length;

/** Who has not been given a job today. */
export const free = (pack: DispatchPack, team: Team): string[] =>
  dutyOf(pack, team).filter((who) => jobsOf(team, who).length < capacity(pack, team.play, who));

/** Who could still go somewhere today, at once or instead of a job that has not begun. */
export const available = (pack: DispatchPack, team: Team): string[] =>
  dutyOf(pack, team).filter((who) => doneBy(team, who) < capacity(pack, team.play, who));

export const canDo = (pack: DispatchPack, team: Team, job: string, block: number): boolean =>
  team.play.jobs.includes(job) && !team.done.includes(job) && block <= untilOf(pack, job);

/** Send a colleague to a job, or nobody. Until the part of the day ends, this can be changed. */
export function assign(
  pack: DispatchPack,
  team: Team,
  job: string,
  who: string | null,
  block: number,
): Team {
  if (!canDo(pack, team, job, block)) return team;
  if (who && !available(pack, team).includes(who)) return team;
  const sent = { ...team.play.sent };
  delete sent[job];
  if (who) {
    const waiting = jobsOf(team, who).filter((id) => id !== job && !team.done.includes(id));
    const room = capacity(pack, team.play, who) - doneBy(team, who);
    for (const id of waiting.slice(0, Math.max(0, waiting.length - room + 1))) delete sent[id];
    sent[job] = who;
  }
  return { ...team, play: { ...team.play, sent } };
}

/** Who is on the way to a job now. */
export const underWay = (team: Team): { job: string; who: string }[] =>
  team.play.jobs.flatMap((job) => {
    const who = team.play.sent[job];
    return who && who !== YOU && !team.done.includes(job) ? [{ job, who }] : [];
  });

// --- The morning meeting and the secretary's call ---

export const meetingOpen = (team: Team, block: number): boolean =>
  block < EVENING && team.met < team.play.day && team.play.jobs.length > team.done.length;

export const holdMeeting = (team: Team): Team => ({ ...team, met: team.play.day });

const FITS: Fit[] = ["good", "maybe", "risky"];

/** A job that runs out in this part of the day, and the colleague who fits it best. */
export function secretaryCall(
  pack: DispatchPack,
  team: Team,
  block: number,
): { job: string; who: string; others: number } | null {
  if (block === 0 || block >= EVENING) return null;
  const waiting = openJobs(pack, team, block).filter((job) => !job.who && job.until === block);
  const idleNow = free(pack, team);
  const [job] = waiting;
  if (!job || !idleNow.length) return null;
  const best = FITS.flatMap((fit) =>
    job.people.filter((p) => p.fit === fit && idleNow.includes(p.id)),
  )[0]!;
  return { job: job.id, who: best.id, others: waiting.length - 1 };
}

// --- Scenes ---

/** The next scene that waits, once nothing else is open. */
function proceed(pack: DispatchPack, team: Team): Team {
  const [first, ...queue] = team.queue;
  if (team.play.now || !first) return team;
  const play = centred(team.play);
  if (first.kind === "visit") return { ...team, queue, play: visit(pack, play, 0) };
  return { ...team, queue, play: playStep(pack, play, first) };
}

/** What the adviser makes of it all: the last page of her visit. */
function report(pack: DispatchPack, play: DispatchState): DispatchState {
  const { stamp, say } = verdict(pack, play);
  const list = marks(pack, play);
  return {
    ...idle(play),
    phase: "visit",
    stop: REPORT,
    now: {
      id: "visit/report",
      title: "What the adviser writes",
      place: "embassy",
      faces: ["adviser"],
      lines: [
        pick(say, known(pack, play))?.text ?? stamp,
        `Her list: ${ready(pack, play)} of ${list.length} things were ready.`,
      ],
      got: stamp,
      c: 0,
      o: 0,
    },
  };
}
const REPORT = "report";

/** The Next button of a scene; a fax that is still open goes back on the pile. */
export function closeNow(pack: DispatchPack, team: Team): Team {
  const { play } = team;
  if (!play.now || (play.now.waiting && play.phase !== "fax")) return team;
  if (play.phase === "visit" && play.stop !== REPORT) {
    const on = next(pack, centred(play));
    if (on.phase === "visit") return { ...team, play: on };
    return { ...team, play: report(pack, on) };
  }
  return proceed(pack, { ...team, play: idle({ ...play, stop: null }) });
}

export function answerNow(pack: DispatchPack, team: Team, index: number): Team {
  const fax = team.play.phase === "fax" ? team.play.fax : null;
  const play = answer(pack, team.play, index);
  if (play === team.play) return team;
  const settled = fax !== null && !play.now?.waiting;
  return settled
    ? withNewJobs(pack, { ...team, play, answered: [...team.answered, fax] })
    : { ...team, play };
}

/** The answer to a fax can make a job of today possible that was not on the list. */
function withNewJobs(pack: DispatchPack, team: Team): Team {
  const { play } = team;
  const facts = known(pack, play);
  const more = (dayOf(pack, play.day)?.fresh ?? []).filter(
    (id) =>
      jobOf(pack, id)?.when && holds(jobOf(pack, id)!.when, facts) && !play.shown.includes(id),
  );
  if (!more.length) return team;
  return {
    ...team,
    play: { ...play, jobs: [...play.jobs, ...more], shown: [...play.shown, ...more] },
  };
}

// --- What the player does in person ---

export function doJob(pack: DispatchPack, team: Team, job: string): Team {
  if (team.play.now || !team.play.jobs.includes(job) || team.done.includes(job)) return team;
  const sent = { ...team.play.sent, [job]: YOU };
  const play = playStep(pack, centred({ ...team.play, sent }), { kind: "job", job, who: YOU });
  return { ...team, done: [...team.done, job], play };
}

/** The player can sit down with this person: once a day, while there is something to say. */
export const visitable = (pack: DispatchPack, team: Team, who: string): boolean =>
  !team.play.now && !team.visited.includes(who) && !!meetingWith(pack, team.play, who);

export function startVisit(pack: DispatchPack, team: Team, who: string): Team {
  if (!visitable(pack, team, who)) return team;
  const meeting = meetingWith(pack, team.play, who)!.id;
  return {
    ...team,
    visited: [...team.visited, who],
    play: playStep(pack, centred(team.play), { kind: "meet", who, meeting }),
  };
}

export const talks = (pack: DispatchPack, team: Team, block: number) =>
  block === EVENING && !team.talked
    ? (dayOf(pack, team.play.day)?.evening ?? []).map(({ who, wants }, index) => ({
        index,
        who,
        wants,
      }))
    : [];

export function startTalk(pack: DispatchPack, team: Team, index: number): Team {
  if (team.play.now || team.talked) return team;
  const play = talkTo(pack, { ...centred(team.play), phase: "evening" }, index);
  return play.now ? { ...team, talked: true, play } : team;
}

// --- Faxes ---

export interface TeamFax {
  index: number;
  from: string;
  subject: string;
  secret: boolean;
  /** It wants an answer and has none yet. */
  open: boolean;
}

export const faxes = (pack: DispatchPack, team: Team): TeamFax[] =>
  (dayOf(pack, team.play.day)?.faxes ?? []).flatMap((_, index) => {
    const paper = layFax(pack, team.play, index)?.now;
    if (!paper) return [];
    return {
      index,
      from: paper.fax!.from,
      subject: paper.title,
      secret: !!paper.fax!.secret,
      open: !!paper.waiting && !team.answered.includes(index),
    };
  });

export function openFax(pack: DispatchPack, team: Team, index: number): Team {
  if (team.play.now) return team;
  const play = layFax(pack, centred(team.play), index);
  if (!play?.now) return team;
  if (!team.answered.includes(index)) return { ...team, play };
  // An answered fax can be read again, without its answers.
  const { waiting: _, ...now } = play.now;
  return { ...team, play: { ...play, now } };
}

// --- The parts of the day ---

/**
 * A part of the day ends: whoever was sent comes back with a result, and jobs nobody went to in
 * time are lost. Then the next part begins, with the call or the visit that belongs to it. After
 * the evening the next day opens. `home` says whether the player is at the embassy, by the phone.
 */
export function endBlock(
  pack: DispatchPack,
  team: Team,
  { day, block, home }: { day: number; block: number; home: boolean },
): Team & { lapsed: string[] } {
  if (block >= EVENING) {
    const lapsed = faxes(pack, team).flatMap((fax) => (fax.open ? [fax.subject] : []));
    if (!dayOf(pack, day + 1)) return { ...team, lapsed };
    // Only what nobody did today can come back tomorrow.
    const { jobs: today, sent } = team.play;
    const left = team.play.left.filter((id) => today.includes(id) && !sent[id]);
    return { ...openDay(pack, { ...team.play, left }, day + 1), lapsed };
  }
  const back = underWay(team);
  const lost = team.play.jobs.filter(
    (id) =>
      !team.done.includes(id) && !back.some(({ job }) => job === id) && untilOf(pack, id) <= block,
  );
  const queue: Team["queue"] = [
    ...back.map(({ job, who }) => ({ kind: "job" as const, job, who })),
    ...lost.map((job) => ({ kind: "job" as const, job, who: null })),
  ];
  if (block + 1 === AFTERNOON && dayOf(pack, day)?.call) queue.push({ kind: "call", away: !home });
  if (block + 1 === EVENING && day === ADVISER_DAY) queue.push({ kind: "visit" });
  const done = [...team.done, ...back.map(({ job }) => job), ...lost];
  return { ...proceed(pack, { ...team, done, queue }), lapsed: [] };
}

// --- Saving ---

/** A saved team this version can go on with, or null. */
export function inPack(pack: DispatchPack, value: unknown): Team | null {
  const saved = value as Partial<Team> | null | undefined;
  if (!saved?.play) return null;
  // The adviser's last page is not a stop of her visit; for the check it stands for the last one.
  const { stop } = saved.play;
  const play = stop === REPORT ? { ...saved.play, stop: pack.visit.at(-1)!.id } : saved.play;
  if (!readGame(pack, play)) return null;
  const lists = [saved.queue, saved.done, saved.answered, saved.visited];
  const known = new Set(pack.jobs.map((job) => job.id));
  const usable =
    lists.every(Array.isArray) &&
    typeof saved.met === "number" &&
    typeof saved.talked === "boolean" &&
    saved.queue!.every((step) => step.kind !== "job" || known.has(step.job));
  return usable ? (saved as Team) : null;
}
