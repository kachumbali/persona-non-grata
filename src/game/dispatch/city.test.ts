import { describe, expect, it } from "vitest";
import { fixture } from "./fixture";
import {
  answer,
  begin,
  choose,
  destinations,
  go,
  jobView,
  memoriesOf,
  mood,
  newGame,
  next,
  scenes,
  send,
  startDay,
  talkTo,
  toTeam,
  toYou,
  type DispatchState,
  type Trip,
} from "./rules";
import type { DispatchPack, Memory } from "./types";

/** The parts of the old game inside the new days: the fax, your own way, and people who remember. */
const pack = fixture();

/** Press Next until the test is true, answering every question with the first answer. */
function through(
  state: DispatchState,
  stop: (s: DispatchState) => boolean,
  from: DispatchPack = pack,
): DispatchState {
  let s = state;
  for (let i = 0; i < 80 && !stop(s); i++) {
    if (s.now?.waiting) s = answer(from, s, s.now.waiting[0]!.index);
    s = next(from, s);
  }
  return s;
}
/** The newspaper of Day 2. Ann gets a permit for a ship unless somebody else is sent. */
function dayTwo(sent: Record<string, string> = { permit: "ann", story: "bob" }): DispatchState {
  let s = begin(pack, choose(pack, newGame(pack), "diplomat-1"));
  for (const [job, who] of Object.entries(sent)) s = send(pack, s, job, who);
  s = through(startDay(pack, s), (x) => x.phase === "evening");
  return next(pack, answer(pack, talkTo(pack, s, 0), 0));
}
const town = (s = dayTwo()) => through(s, (x) => x.phase === "town");
const person = (id: string): Trip => ({ kind: "person", id });
const job = (id: string): Trip => ({ kind: "job", id });
/** Day 2 with Ann on her way to the chairs: the player can decide where to go. */
const you = (s = town()) => toYou(pack, send(pack, s, "chairs", "ann"));
const out = (...trips: Trip[]) => trips.reduce((s, trip) => go(pack, s, trip), you());
/** The scene of the first visit of the day. */
const visit = (who: string, s = you()) =>
  through(startDay(pack, go(pack, s, person(who))), (x) => x.steps[x.step]?.kind === "meet");
const remembering = (s: DispatchState, ...memories: Memory[]): DispatchState => ({
  ...s,
  memories: memories.map((memory) => ({ day: 1, ...memory })),
});
const angry: Memory = { who: "bea", what: "You were late.", likes: -1 };
const pleased: Memory = { who: "bea", what: "You were early.", likes: 1 };

describe("the fax", () => {
  it("comes after the newspaper and before the town, one paper after the other", () => {
    let s = dayTwo();
    expect(s.phase).toBe("paper");
    s = next(pack, s);
    expect(s).toMatchObject({ phase: "fax", fax: 0 });
    expect(s.now).toMatchObject({
      id: "fax/2/0/1",
      title: "Hello",
      place: "embassy",
      fax: { from: "Capital", text: "Nothing to report." },
      lines: [],
    });
    expect(s.now?.waiting).toBeUndefined();
    s = next(pack, s);
    expect(s).toMatchObject({ phase: "fax", fax: 1, now: { fax: { secret: true } } });
    expect(s.now?.waiting?.map((a) => a.say)).toEqual(["No.", "Yes."]);
  });

  it("starts the first morning where there is no newspaper", () => {
    const early = fixture();
    early.days[0]!.faxes = [{ from: "Capital", subject: "Hello", text: "You are the boss." }];
    const s = begin(early, choose(early, newGame(early), "diplomat-1"));
    expect(s).toMatchObject({ phase: "fax", day: 1 });
    expect(next(early, s)).toMatchObject({ phase: "town", jobs: ["permit", "diesel", "story"] });
  });

  it("waits for an answer, applies it and keeps the paper on the desk", () => {
    let s = next(pack, next(pack, dayTwo()));
    expect(next(pack, s)).toBe(s);
    const before = s.c;
    s = answer(pack, s, 0);
    expect(s).toMatchObject({ phase: "fax", c: before - 1 });
    expect(s.now).toMatchObject({
      picked: "No.",
      lines: ["They are sad."],
      got: "A sad Capital",
      c: -1,
      fax: { text: "Run an errand for us today." },
    });
    expect(s.seen).toContain("fax/2/1/0/0");
    expect(next(pack, s).phase).toBe("town");
  });

  it("can put a job on the list of the same day", () => {
    const s = next(pack, next(pack, dayTwo()));
    expect(next(pack, answer(pack, s, 0)).jobs).toEqual(["ship", "lights", "road", "chairs"]);
    expect(next(pack, answer(pack, s, 1)).jobs).toEqual(["ship", "lights", "errand", "road"]);
  });

  it("stays silent when no paper fits", () => {
    const s = next(pack, next(pack, dayTwo({ permit: "bob", story: "ann" })));
    expect(s.phase).toBe("town");
  });
});

describe("your own way", () => {
  it("is asked for after the team, and only where the player has time", () => {
    const s = town();
    expect(toYou(pack, s)).toBe(s);
    expect(you()).toMatchObject({ phase: "you", trips: [] });
    const first = begin(pack, choose(pack, newGame(pack), "diplomat-1"));
    const sent = send(pack, first, "permit", "ann");
    expect(toYou(pack, sent)).toBe(sent);
  });

  it("offers the jobs nobody does, and the people in town", () => {
    expect(destinations(pack, you()).map((d) => [d.kind, d.id, d.who, d.place])).toEqual([
      ["job", "ship", null, "port"],
      ["job", "lights", null, "office"],
      // Dan is met at this job, so he is not listed a second time.
      ["job", "road", "dan", "port"],
      ["person", "bea", "bea", "office"],
    ]);
  });

  it("does not disturb a person whom a colleague sees today", () => {
    const s = toYou(pack, send(pack, town(), "road", "ann"));
    expect(destinations(pack, s).find((d) => d.id === "dan")).toMatchObject({
      kind: "person",
      taken: "ann",
    });
    expect(go(pack, s, person("dan"))).toBe(s);
  });

  it("leads to two places, and the oldest choice makes room for a third", () => {
    let s = out(person("bea"), job("ship"));
    expect(s.trips).toEqual([person("bea"), job("ship")]);
    expect(destinations(pack, s).map((d) => d.turn)).toEqual([2, 0, 0, 1]);
    s = go(pack, s, job("lights"));
    expect(s.trips).toEqual([job("ship"), job("lights")]);
    expect(go(pack, s, job("ship")).trips).toEqual([job("lights")]);
    expect(go(pack, s, job("chairs"))).toBe(s);
    expect(go(pack, s, person("eve"))).toBe(s);
  });

  it("can be changed again together with the team", () => {
    let s = toTeam(out(person("bea"), job("road")));
    expect(s).toMatchObject({ phase: "town" });
    expect(jobView(pack, s, "road").who).toBe("you");
    s = send(pack, s, "road", "bob");
    expect(s.trips).toEqual([person("bea")]);
    expect(jobView(pack, s, "road").who).toBe("bob");
  });

  it("forgets a visit when a colleague goes to that person instead", () => {
    const busy = { ...out(person("bea")), jobs: ["chairs", "road", "ship"] };
    const meets = fixture();
    meets.jobs.find((j) => j.id === "ship")!.host = "bea";
    expect(send(meets, toTeam(busy), "ship", "bob").trips).toEqual([]);
  });

  it("takes turns with the results of the team", () => {
    const team = send(pack, send(pack, town(), "chairs", "ann"), "road", "bob");
    const s = go(pack, go(pack, toYou(pack, team), person("bea")), job("ship"));
    expect(startDay(pack, s).steps).toEqual([
      { kind: "job", job: "road", who: "bob" },
      { kind: "meet", who: "bea", meeting: "bea-first" },
      { kind: "call", away: true },
      { kind: "job", job: "chairs", who: "ann" },
      { kind: "job", job: "ship", who: "you" },
      { kind: "job", job: "lights", who: null },
    ]);
  });
});

describe("a visit", () => {
  it("opens with the person, their place and what they want to know", () => {
    const s = visit("bea");
    expect(s.now).toMatchObject({
      id: "meet/bea-first",
      title: "Bea",
      place: "office",
      faces: ["you", "bea"],
      things: ["letter"],
      lines: ["Bea looks up.", "“What do you want?” she asks."],
    });
    expect(s.now?.waiting?.map((a) => a.say)).toEqual(["Nothing.", "Two things."]);
  });

  it("applies the answer, says who will remember it and writes it into the day", () => {
    const s = answer(pack, visit("bea"), 0);
    expect(s.now).toMatchObject({
      picked: "Nothing.",
      got: "A friend",
      memory: { who: "bea", likes: 1 },
    });
    expect(memoriesOf(s, "bea")).toEqual([
      expect.objectContaining({ day: 2, what: "You wanted nothing." }),
    ]);
    expect(s.log.at(-1)).toMatchObject({ title: "Visit Bea", who: "you", got: "A friend" });
    expect(s.seen).toContain("meet/bea-first/0");
  });

  it("goes on when an answer leads to another question", () => {
    let s = answer(pack, visit("bea"), 1);
    expect(s.now).toMatchObject({
      id: "meet/bea-first/1",
      picked: "Two things.",
      lines: ["She counts.", "“Is one of them a goat?”"],
      things: ["page"],
    });
    expect(s.now?.got).toBeUndefined();
    expect(s.now?.waiting?.map((a) => a.say)).toEqual(["Your chair.", "I forgot."]);
    expect(next(pack, s)).toBe(s);
    s = answer(pack, s, 0);
    expect(s.now).toMatchObject({ id: "meet/bea-first/1/0", got: "A chair", c: 1 });
    expect(s.now?.waiting).toBeUndefined();
    expect(s.path).toEqual([]);
    expect(next(pack, s).step).toBe(s.step + 1);
  });

  it("depends on how the person feels about you", () => {
    const met = (s: DispatchState) => visit("bea", s).now?.id;
    expect(met(you())).toBe("meet/bea-first");
    expect(met(remembering(you(), angry))).toBe("meet/bea-angry");
    expect(met(remembering(you(), pleased))).toBe("meet/bea-friend");
    expect(met(remembering(you(), pleased, angry))).toBe("meet/bea-first");
  });

  it("names the person as the one behind what they arranged", () => {
    const s = answer(pack, visit("bea", remembering(you(), pleased)), 0);
    expect(s).toMatchObject({ facts: { permit: "ok" }, by: { permit: "bea" } });
  });

  it("does not happen twice, and then the person has no time", () => {
    const s = { ...you(), met: ["bea-first"] };
    expect(destinations(pack, s).find((d) => d.id === "bea")).toMatchObject({ closed: true });
    expect(go(pack, s, person("bea"))).toBe(s);
    expect(visit("bea").met).toEqual(["bea-first"]);
  });
});

describe("what people remember", () => {
  it("adds up to a word: good, bad or nothing special", () => {
    const s = you();
    expect(mood(s, "bea")).toBe("");
    expect(mood(remembering(s, pleased), "bea")).toBe("good");
    expect(mood(remembering(s, angry), "bea")).toBe("bad");
    expect(mood(remembering(s, angry, pleased), "bea")).toBe("");
    expect(mood(remembering(s, angry), "dan")).toBe("");
  });

  it("can also be the work of a colleague, and it changes what happens there", () => {
    const strict = fixture();
    const road = strict.jobs.find((j) => j.id === "road")!;
    road.who["ann"] = [
      {
        fit: "good",
        why: "He likes you.",
        say: ["Fine."],
        got: "Fine",
        when: { "mood.dan": "good" },
      },
      {
        fit: "risky",
        why: "He does not.",
        say: ["Shouting."],
        got: "Trouble",
        memory: { who: "dan", what: "Ann shouted.", likes: -1 },
      },
    ];
    const fit = (s: DispatchState) => jobView(strict, s, "road").people[0]?.fit;
    const liked = remembering(town(), { who: "dan", what: "You waved.", likes: 1 });
    expect([fit(town()), fit(liked)]).toEqual(["risky", "good"]);
    const s = startDay(strict, send(strict, town(), "road", "ann"));
    expect(mood(s, "dan")).toBe("bad");
    expect(s.now?.memory).toEqual({ who: "dan", likes: -1 });
  });
});

describe("the dinner", () => {
  const guests = {
    ...pack,
    visit: [
      {
        id: "guests",
        title: "The guests",
        place: "office",
        face: "cat",
        lines: [[{ text: "She asks about you." }]],
        tales: { max: 2, nobody: { text: "“Who?” asks Bea.", c: -1 } },
      },
    ],
  };
  const tells = (who: string, likes: number, text: string, day = 1) => ({
    day,
    who,
    what: text,
    likes,
    tells: { text, c: likes > 0 ? 1 : -1 },
  });
  const dinner = (memories: DispatchState["memories"], from: DispatchPack = guests) =>
    through(startDay(pack, { ...you(), memories }), (x) => x.phase === "visit", from);

  it("lets the people who remember something tell the adviser about you", () => {
    const s = dinner([tells("bea", 1, "Bea: fine."), tells("dan", -2, "Dan: awful.")]);
    expect(s.now).toMatchObject({
      lines: ["She asks about you.", "Dan: awful.", "Bea: fine."],
      voices: ["", "dan", "bea"],
      faces: ["cat", "dan"],
      c: 0,
    });
  });

  it("hears the latest story of every person, and not more people than there is time for", () => {
    const one = {
      ...guests,
      visit: [{ ...guests.visit[0]!, tales: { ...guests.visit[0]!.tales, max: 1 } }],
    };
    const memories = [
      tells("bea", 1, "Bea: old."),
      { day: 2, who: "bea", what: "Something small.", likes: 1 },
      tells("bea", 1, "Bea: new.", 2),
      tells("dan", 1, "Dan: fine."),
    ];
    expect(dinner(memories, one).now).toMatchObject({
      lines: ["She asks about you.", "Bea: new."],
      c: 1,
    });
  });

  it("is bad for somebody whom nobody has met", () => {
    expect(dinner([]).now).toMatchObject({
      lines: ["She asks about you.", "“Who?” asks Bea."],
      c: -1,
    });
  });
});

describe("the scenes that can be seen", () => {
  it("counts the answers to a fax and every end of a conversation", () => {
    const all = scenes(pack);
    expect(all.filter((id) => id.startsWith("fax/"))).toEqual(["fax/2/1/0/0", "fax/2/1/0/1"]);
    expect(all.filter((id) => id.startsWith("meet/bea-first"))).toEqual([
      "meet/bea-first/0",
      "meet/bea-first/1/0",
      "meet/bea-first/1/1",
    ]);
  });
});
