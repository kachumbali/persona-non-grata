import { describe, expect, it } from "vitest";
import { fixture } from "./fixture";
import {
  answer,
  begin,
  choose,
  free,
  go,
  holds,
  jobView,
  marks,
  newGame,
  next,
  personView,
  pick,
  send,
  startDay,
  talkTo,
  toYou,
  verdict,
  type DispatchState,
} from "./rules";

const pack = fixture();
const town = (): DispatchState => begin(pack, choose(pack, newGame(pack), "diplomat-1"));
/** Press Next until the phase changes, answering every question with the first answer. */
function through(state: DispatchState, stop: (s: DispatchState) => boolean): DispatchState {
  let s = state;
  for (let i = 0; i < 60 && !stop(s); i++) {
    if (s.now?.waiting) s = answer(pack, s, s.now.waiting[0]!.index);
    s = next(pack, s);
  }
  return s;
}
const evening = (s: DispatchState) => through(s, (x) => x.phase !== "steps");
/** Read the newspaper and the faxes, up to the town. */
const morning = (s: DispatchState) => through(s, (x) => x.phase === "town");
/** Day 1 with these assignments, a talk, and on to the town of Day 2. */
function dayTwo(sent: Record<string, string>, talk = 0, reply = 0): DispatchState {
  let s = town();
  for (const [job, who] of Object.entries(sent)) s = send(pack, s, job, who);
  s = evening(startDay(pack, s));
  s = answer(pack, talkTo(pack, s, talk), reply);
  return morning(next(pack, s));
}

describe("facts", () => {
  it("compares every named fact, and an empty string means not set", () => {
    expect(holds(undefined, {})).toBe(true);
    expect(holds({ a: "x" }, { a: "x" })).toBe(true);
    expect(holds({ a: "x" }, {})).toBe(false);
    expect(holds({ a: "" }, {})).toBe(true);
    expect(holds({ a: ["", "y"], b: "z" }, { a: "y", b: "z" })).toBe(true);
    expect(holds({ a: "x", b: "z" }, { a: "x" })).toBe(false);
  });

  it("uses the first variant that holds", () => {
    const list = [{ when: { a: "x" }, text: "one" }, { text: "two" }];
    expect(pick(list, { a: "x" })?.text).toBe("one");
    expect(pick(list, {})?.text).toBe("two");
    expect(pick([{ when: { a: "x" }, text: "one" }], {})).toBeUndefined();
    expect(pick({ text: "only" }, {})?.text).toBe("only");
  });
});

describe("the morning", () => {
  it("starts with a face, a greeting and the jobs of Day 1", () => {
    const fresh = newGame(pack);
    expect(fresh).toMatchObject({ phase: "who", day: 1, c: 5, o: 5 });
    expect(choose(pack, fresh, "nobody").phase).toBe("who");
    const met = choose(pack, fresh, "diplomat-2");
    expect(met).toMatchObject({ phase: "hello", face: "diplomat-2" });
    expect(begin(pack, met)).toMatchObject({
      phase: "town",
      jobs: ["permit", "diesel", "story"],
    });
  });

  it("sends one person to one job, moves a busy person and takes a person back", () => {
    let s = send(pack, town(), "permit", "ann");
    expect(s.sent).toEqual({ permit: "ann" });
    s = send(pack, s, "diesel", "ann");
    expect(s.sent).toEqual({ diesel: "ann" });
    s = send(pack, s, "diesel", "bob");
    expect(s.sent).toEqual({ diesel: "bob" });
    s = send(pack, s, "diesel", "bob");
    expect(s.sent).toEqual({});
  });

  it("refuses people who are not on duty, unknown jobs and the player on Day 1", () => {
    const s = town();
    expect(send(pack, s, "permit", "cat")).toBe(s);
    expect(send(pack, s, "permit", "you")).toBe(s);
    expect(send(pack, s, "road", "ann")).toBe(s);
  });

  it("says who is still free", () => {
    expect(free(pack, town())).toEqual(["ann", "bob"]);
    expect(free(pack, send(pack, town(), "permit", "bob"))).toEqual(["ann"]);
  });

  it("shows a job with everybody who can go, how well they fit and where they are", () => {
    const view = jobView(pack, send(pack, town(), "diesel", "bob"), "permit");
    expect(view).toMatchObject({ title: "Do permit", who: null });
    expect(view.people).toEqual([
      { id: "ann", fit: "maybe", why: "Because.", at: null },
      { id: "bob", fit: "maybe", why: "Because.", at: "diesel" },
    ]);
  });

  it("shows a person with every job of the day", () => {
    const view = personView(pack, send(pack, town(), "diesel", "bob"), "bob");
    expect(view.map((j) => [j.job, j.here])).toEqual([
      ["permit", false],
      ["diesel", true],
      ["story", false],
    ]);
  });
});

describe("the day", () => {
  it("does not start before somebody is sent", () => {
    const s = town();
    expect(startDay(pack, s)).toBe(s);
  });

  it("plays the jobs, the call in between, and the jobs nobody went to at the end", () => {
    const s = startDay(pack, send(pack, send(pack, town(), "permit", "bob"), "story", "ann"));
    expect(s.steps).toEqual([
      { kind: "job", job: "permit", who: "bob" },
      { kind: "call", away: false },
      { kind: "job", job: "story", who: "ann" },
      { kind: "job", job: "diesel", who: null },
    ]);
  });

  it("applies a result when its scene opens, once, and remembers who did it", () => {
    const s = startDay(pack, send(pack, town(), "permit", "bob"));
    expect(s).toMatchObject({ phase: "steps", step: 0, o: 4, facts: { permit: "ok" } });
    expect(s.by).toEqual({ permit: "bob" });
    expect(s.now).toMatchObject({ lines: ["A permit."], got: "A permit", c: 0, o: -1 });
    expect(s.now?.waiting).toBeUndefined();
  });

  it("names the lines of the adviser's list that a result changes, and what they were", () => {
    const s = startDay(pack, send(pack, town(), "permit", "bob"));
    expect(s.now?.checks).toEqual([{ id: "plane", was: "open" }]);
    // The phone call has nothing to do with the list.
    expect(answer(pack, next(pack, s), 1).now?.checks).toBeUndefined();
  });

  it("waits for an answer on the phone and ignores Next until there is one", () => {
    let s = next(pack, startDay(pack, send(pack, town(), "permit", "bob")));
    expect(s.now?.waiting?.map((a) => a.say)).toEqual(["Hire it.", "Move it."]);
    expect(next(pack, s)).toBe(s);
    s = answer(pack, s, 1);
    expect(s.now).toMatchObject({ picked: "Move it.", lines: ["Moved."], got: "Goat moved" });
    expect(s.facts["goat"]).toBe("moved");
    expect(answer(pack, s, 0)).toBe(s);
  });

  it("never leaves the range from 0 to 10 and reports the real change", () => {
    let s = town();
    s = { ...s, o: 10 };
    s = startDay(pack, send(pack, s, "permit", "ann"));
    expect(s.o).toBe(10);
    expect(s.now?.o).toBe(0);
  });

  it("ends the posting after the scene in which a number falls to 0", () => {
    let s = startDay(pack, send(pack, town(), "permit", "bob"));
    s = through(s, (x) => x.phase !== "steps");
    expect(s).toMatchObject({ phase: "end", over: "o", o: 0 });
  });
});

describe("the picture of a scene", () => {
  const diesel = (who: string) => startDay(pack, send(pack, town(), "diesel", who)).now;
  const nobody = through(
    startDay(pack, send(pack, town(), "permit", "ann")),
    (s) => s.now?.title === "Do diesel",
  ).now;

  it("shows the thing a job is about, unless the result names another one", () => {
    expect(diesel("bob")?.things).toEqual(["barrels"]);
    expect(diesel("ann")?.things).toEqual(["letter"]);
    expect(nobody?.things).toEqual(["barrels"]);
    expect(startDay(pack, send(pack, town(), "permit", "ann")).now?.things).toBeUndefined();
  });

  it("shows who is met there, unless the result names somebody else or nobody", () => {
    expect(nobody?.faces).toEqual(["max"]);
    expect(diesel("ann")?.faces).toEqual(["ann", "cat"]);
    expect(diesel("bob")?.faces).toEqual(["bob"]);
  });

  it("shows the thing somebody calls or comes about, and what an answer makes of it", () => {
    const call = next(pack, startDay(pack, send(pack, town(), "permit", "bob")));
    expect(call.now?.things).toEqual(["goat"]);
    expect(answer(pack, call, 0).now?.things).toEqual(["goat-badge"]);
    expect(answer(pack, call, 1).now?.things).toEqual(["goat"]);
    const late = evening(answer(pack, call, 1));
    expect(late.phase).toBe("end");
    const talk = talkTo(pack, { ...late, phase: "evening" }, 1);
    expect(talk.now?.things).toEqual(["cake"]);
    expect(answer(pack, talk, 0).now?.things).toEqual(["cake"]);
  });

  it("is dark at night and without light", () => {
    expect(diesel("bob")?.dark).toBe(true);
    expect(diesel("ann")?.dark).toBe(false);
    expect(nobody?.dark).toBe(true);
    const talk = talkTo(pack, { ...town(), phase: "evening" }, 0);
    expect(answer(pack, talk, 0).now?.dark).toBe(true);
    const two = dayTwo({ permit: "ann", story: "bob" });
    const landing = evening(startDay(pack, send(pack, two, "road", "ann")));
    expect(landing.now?.dark).toBeUndefined();
    const inside = next(pack, answer(pack, landing, 0));
    expect(inside).toMatchObject({ stop: "dark", now: { dark: true } });
  });

  it("shows during the visit what its lines are about", () => {
    const landing = (permit: string) => {
      const s = { ...dayTwo({ permit: "ann", story: "bob" }), facts: { permit, goat: "hired" } };
      return evening(startDay(pack, send(pack, s, "road", "ann"))).now;
    };
    expect(landing("ok")?.things).toEqual(["plane", "goat-badge"]);
    expect(landing("ship")?.things).toEqual(["goat-badge"]);
  });

  it("shows a thing once, even if two lines of the visit are about it", () => {
    const lines = [[{ text: "The goat.", things: ["goat"] }], [{ text: "It.", things: ["goat"] }]];
    const twice = { ...pack, visit: [{ ...pack.visit[0]!, lines }] };
    const last = through(
      startDay(pack, send(pack, dayTwo({ permit: "ann", story: "bob" }), "road", "ann")),
      (x) => x.step === x.steps.length - 1,
    );
    expect(next(twice, last)).toMatchObject({ phase: "visit", now: { things: ["goat"] } });
  });
});

describe("the evening and the next day", () => {
  const sent = { permit: "ann", story: "bob" };

  it("offers the talks after the last scene and plays one of them", () => {
    let s = evening(
      startDay(pack, send(pack, send(pack, town(), "permit", "ann"), "story", "bob")),
    );
    expect(s.phase).toBe("evening");
    s = talkTo(pack, s, 0);
    expect(s).toMatchObject({ phase: "talk", talk: 0, now: { lines: ["I am tired."] } });
    s = answer(pack, s, 1);
    expect(s.tomorrow).toEqual({ cat: "two" });
  });

  it("opens the next morning with the newspaper that fits, and its effect", () => {
    let s = evening(
      startDay(pack, send(pack, send(pack, town(), "permit", "bob"), "story", "ann")),
    );
    s = next(pack, answer(pack, talkTo(pack, s, 0), 0));
    expect(s).toMatchObject({ day: 2, phase: "paper", today: { cat: "rested" }, tomorrow: {} });
    expect(s.paper?.map((p) => p.head)).toEqual(["NOTHING", "GOAT"]);
    expect(s.o).toBe(5);
    expect(morning(s).phase).toBe("town");
  });

  it("brings back what was left and fills the list with new jobs", () => {
    expect(dayTwo(sent).jobs).toEqual(["ship", "lights", "road", "chairs"]);
    expect(dayTwo({ permit: "bob", diesel: "ann", story: "cat" }).jobs).not.toContain("lights");
  });

  it("lists a job with a condition again for as long as the condition holds", () => {
    let s = evening(
      startDay(pack, send(pack, send(pack, town(), "permit", "ann"), "story", "bob")),
    );
    s = { ...s, shown: [...s.shown, "ship", "lights"] };
    s = morning(next(pack, answer(pack, talkTo(pack, s, 0), 0)));
    expect(s.jobs).toEqual(["ship", "lights", "road", "chairs"]);
  });

  it("fills up from the pool, first with the jobs of which the player has seen least", () => {
    let s = evening(
      startDay(pack, send(pack, send(pack, town(), "permit", "bob"), "story", "ann")),
    );
    s = { ...s, facts: { ...s.facts, power: "" } };
    const jobs = (seen: string[]) =>
      morning(next(pack, answer(pack, talkTo(pack, { ...s, seen }, 0), 0))).jobs;
    expect(jobs([])).toEqual(["road", "chairs", "bed", "nap"]);
    expect(jobs(["nap/ann/0"])).toEqual(["road", "chairs", "bed", "tea"]);
    expect(jobs(["nap/ann/0", "tea/ann/0", "tea/bob/0"])[3]).toBe("nap");
  });

  it("gives a person two jobs when the evening arranged it", () => {
    let s = dayTwo(sent, 0, 1);
    s = send(pack, send(pack, s, "road", "cat"), "chairs", "cat");
    expect(s.sent).toEqual({ road: "cat", chairs: "cat" });
    s = send(pack, s, "ship", "cat");
    expect(s.sent).toEqual({ ship: "cat", chairs: "cat" });
  });

  it("remembers the person who wanted to talk as the one behind the result", () => {
    expect(dayTwo(sent, 1).by["baker"]).toBe("ann");
  });

  it("knows the day, so the same job can end differently", () => {
    let s = startDay(pack, send(pack, dayTwo(sent), "road", "ann"));
    s = through(s, (x) => x.now?.title === "Do chairs");
    expect(s.now?.got).toBe("no chairs on Day 2");
  });

  it("adds what the evening brought to the scene it belongs to, once", () => {
    const rested = startDay(pack, send(pack, dayTwo(sent, 0, 0), "road", "cat"));
    expect(rested.now).toMatchObject({ lines: ["road by cat.", "She is rested."], o: 1 });
    let cake = dayTwo(sent, 1, 0);
    cake = send(pack, send(pack, cake, "lights", "ann"), "chairs", "bob");
    cake = startDay(pack, cake);
    expect(cake.now?.lines).toContain("The cake is gone.");
    expect(next(pack, cake).now?.lines).not.toContain("The cake is gone.");
  });
});

describe("going in person", () => {
  const sent = { permit: "ann", story: "bob" };
  /** Day 2: Ann tests the road and the player does these jobs. */
  const out = (talk: number, ...jobs: string[]) =>
    startDay(
      pack,
      jobs.reduce(
        (s, id) => go(pack, s, { kind: "job", id }),
        toYou(pack, send(pack, dayTwo(sent, talk), "road", "ann")),
      ),
    );

  it("asks the player and applies the answer", () => {
    let s = next(pack, out(0, "ship"));
    expect(s.now).toMatchObject({ faces: ["you"], lines: ["What about ship?"] });
    s = answer(pack, s, 0);
    expect(s.now).toMatchObject({ lines: ["Yes it is."], got: "ship yes", c: 1 });
    expect(s.log.at(-1)).toMatchObject({ title: "Do ship", who: "you", got: "ship yes" });
  });

  it("lets the intern answer the phone while the player is out all day", () => {
    let s = out(0, "ship", "lights");
    expect(s.steps.slice(0, 4)).toEqual([
      { kind: "job", job: "road", who: "ann" },
      { kind: "job", job: "ship", who: "you" },
      { kind: "call", away: true },
      { kind: "job", job: "lights", who: "you" },
    ]);
    s = through(s, (x) => x.step === 2);
    expect(s.now).toMatchObject({ lines: ["Max says yes."], got: "Max said yes" });
    expect(s.by["told"]).toBe("max");
  });

  it("lets the player answer the phone who keeps some time free", () => {
    const s = through(out(0, "ship"), (x) => x.step === 2);
    expect(s.steps[2]).toEqual({ kind: "call", away: false });
    expect(s.now?.waiting?.map((a) => a.say)).toContain("Yes.");
  });

  it("hands the call to the player when the intern does not decide", () => {
    const s = through(out(1, "ship", "lights"), (x) => x.step === 2);
    expect(s.now?.lines[0]).toBe("Max finds you and hands you the phone.");
    expect(s.now?.waiting?.map((a) => a.say)).toContain("Yes.");
  });

  it("offers only the answers that fit what happened before", () => {
    const s = next(pack, startDay(pack, send(pack, dayTwo(sent), "road", "ann")));
    const call = s.now?.waiting ? s : next(pack, s);
    expect(call.now?.waiting?.map((a) => a.say)).toEqual(["Yes.", "Ask the goat."]);
  });
});

describe("the visit", () => {
  const last = (job: string) =>
    evening(startDay(pack, send(pack, dayTwo({ permit: "ann", story: "bob" }), job, "ann")));

  it("follows the last day and shows what was arranged", () => {
    const s = last("road");
    expect(s).toMatchObject({ phase: "visit", stop: "landing" });
    expect(s.now).toMatchObject({
      lines: ["She is tied up.", "The goat waves.", "Is that your goat?"],
      faces: ["ann", "bob"],
    });
    expect(s.now?.waiting).toHaveLength(2);
  });

  it("skips stops that do not apply and stops without a line", () => {
    let s = next(pack, answer(pack, last("lights"), 0));
    expect(s.stop).toBe("dark");
    s = next(pack, s);
    expect(s.stop).toBe("bye");
    expect(next(pack, s).phase).toBe("end");
  });

  it("knows during the visit how much was ready", () => {
    const bye = (facts: Record<string, string>) => {
      const s = { ...last("road"), facts };
      return through(s, (x) => x.stop === "bye").now?.lines[1];
    };
    expect(bye({ permit: "ok" })).toBe("All was ready.");
    expect(bye({ permit: "ship" })).toBe("Most was ready.");
    expect(bye({ permit: "none" })).toBe("Most was ready.");
    expect(bye({ permit: "none", power: "off" })).toBe("Little was ready.");
  });

  it("marks the adviser's list and picks the first verdict that holds", () => {
    const s = last("road");
    expect(marks(pack, s).map((m) => [m.id, m.mark, m.by])).toEqual([
      ["plane", "odd", "ann"],
      ["light", "bad", null],
    ]);
    expect(verdict(pack, { ...s, facts: { permit: "ok" } }).stamp).toBe("READY");
    expect(verdict(pack, { ...s, facts: { permit: "none" } }).stamp).toBe("ALMOST");
    expect(verdict(pack, s).stamp).toBe("NO");
  });
});
