import { describe, expect, it } from "vitest";
import { portHesperia2006 } from "../chapters";
import {
  answer,
  begin,
  choose,
  dayOf,
  free,
  jobView,
  newGame,
  next,
  onDuty,
  openTown,
  scenes,
  send,
  startDay,
  talkTo,
  verdict,
  YOU,
  type DispatchState,
} from "./rules";

const pack = portHesperia2006.dispatch!;

/** A seeded random number, so that every run of these tests plays the same games. */
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
type Random = () => number;
type Send = (s: DispatchState, r: Random) => DispatchState;
const one = <T>(list: T[], r: Random): T => list[Math.floor(r() * list.length)]!;

/** Sends everybody somewhere without looking. Now and then the player stays at the phone. */
const careless: Send = (start, r) => {
  let s = start;
  const stays = r() < 0.2;
  const people = () => free(pack, s).filter((who) => who !== YOU || !stays);
  const jobs = () => s.jobs.filter((id) => !s.sent[id]);
  while (people().length && jobs().length) s = send(pack, s, one(jobs(), r), one(people(), r));
  return s;
};
/** Goes through the list from the top and sends the person who fits best. */
const sensible: Send = (start) => {
  const rank = { good: 0, maybe: 1, risky: 3 };
  let s = start;
  for (const job of s.jobs) {
    const people = jobView(pack, s, job).people.filter((p) => free(pack, s).includes(p.id));
    const best = people.sort(
      (a, b) => (a.fit ? rank[a.fit] : 1.5) - (b.fit ? rank[b.fit] : 1.5),
    )[0];
    if (best) s = send(pack, s, job, best.id);
  }
  return s;
};
/** Sends one person a day and lets the rest wait. */
const lazy: Send = (s, r) => send(pack, s, one(s.jobs, r), one(onDuty(pack, s), r));

function play(
  how: Send,
  seed: number,
  look?: (s: DispatchState) => void,
  seen: string[] = [],
): DispatchState {
  const r = random(seed);
  let s = begin(pack, choose(pack, newGame(pack, seen), pack.faces[0]!));
  for (let i = 0; i < 300 && s.phase !== "end"; i++) {
    look?.(s);
    if (s.phase === "paper") s = openTown(s);
    else if (s.phase === "town") s = startDay(pack, how(s, r));
    else if (s.phase === "evening")
      s = talkTo(pack, s, Math.floor(r() * dayOf(pack, s.day)!.evening.length));
    else if (s.now?.waiting) s = answer(pack, s, one(s.now.waiting, r).index);
    else s = next(pack, s);
  }
  return s;
}
const games = (how: Send, count: number, look?: (s: DispatchState) => void) =>
  Array.from({ length: count }, (_, i) => play(how, i + 1, look));
const share = (all: DispatchState[], test: (s: DispatchState) => boolean) =>
  all.filter(test).length / all.length;

describe("playing the three days", () => {
  it("always reaches an ending, with one job too many every day", () => {
    const lists = new Set<string>();
    const all = games(careless, 300, (s) => {
      if (s.phase !== "town") return;
      lists.add(`Day ${s.day}: ${s.jobs.length} jobs, ${onDuty(pack, s).length} people`);
    });
    expect(all.every((s) => s.phase === "end")).toBe(true);
    expect([...lists].sort()).toEqual([
      "Day 1: 4 jobs, 3 people",
      "Day 2: 5 jobs, 4 people",
      "Day 3: 6 jobs, 5 people",
    ]);
  });

  it("never opens a scene without words", () => {
    games(careless, 300, (s) => {
      if (s.now) expect(s.now.lines.every((line) => line.length > 0)).toBe(true);
      if (s.phase === "paper") expect(s.paper!.length).toBeGreaterThan(0);
      if (s.phase === "visit") expect(s.now!.lines.length).toBeGreaterThan(0);
    });
  });

  it("can show every scene that was written to somebody who plays again and again", () => {
    let seen: string[] = [];
    for (let i = 0; i < 1500; i++) seen = play(careless, i + 1, undefined, seen).seen;
    expect(scenes(pack).filter((id) => !seen.includes(id))).toEqual([]);
  });

  it("forgives careless players most of the time, but not those who let things wait", () => {
    expect(share(games(careless, 400), (s) => !!s.over)).toBeLessThan(0.35);
    expect(share(games(careless, 400), (s) => !!s.over)).toBeGreaterThan(0.05);
    expect(share(games(lazy, 400), (s) => !!s.over)).toBeGreaterThan(0.8);
  });

  it("rewards sending the right people, without making it perfect every time", () => {
    const all = games(sensible, 400);
    expect(share(all, (s) => !!s.over)).toBeLessThan(0.05);
    const stamp = (s: DispatchState) => verdict(pack, s).stamp;
    const best = pack.verdicts[0]!.stamp;
    const second = pack.verdicts[1]!.stamp;
    expect(share(all, (s) => [best, second].includes(stamp(s)))).toBeGreaterThan(0.6);
    expect(share(all, (s) => stamp(s) === best)).toBeLessThan(0.5);
  });
});
