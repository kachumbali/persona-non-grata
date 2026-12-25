import { describe, expect, it } from "vitest";
import { portHesperia2006 } from "../chapters";
import { checkChapter } from "../content-check";
import portraits from "../data/portraits.json";
import traits from "../data/traits.json";
import { checkDispatch } from "./check";
import { fixture } from "./fixture";
import type { Answer, DispatchPack } from "./types";

const ids = new Set(portraits.map((p) => p.id));
const check = (pack: DispatchPack) => checkDispatch(pack, ids);
/** The findings after one change to the test pack. */
const after = (change: (pack: DispatchPack) => void) => {
  const pack = fixture();
  change(pack);
  return check(pack);
};
const errors = (change: (pack: DispatchPack) => void) =>
  after(change)
    .filter((f) => f.level === "error")
    .map((f) => `${f.path}: ${f.message}`)
    .join("\n");
const warnings = (change: (pack: DispatchPack) => void) =>
  after(change)
    .filter((f) => f.level === "warning")
    .map((f) => `${f.path}: ${f.message}`)
    .join("\n");

describe("the content of the three days", () => {
  it("has no errors and no warnings", () => {
    expect(check(portHesperia2006.dispatch!)).toEqual([]);
  });

  it("is part of the content checker, which refuses unknown fields", () => {
    const pack = structuredClone(portHesperia2006);
    Object.assign(pack.dispatch!.jobs[0]!, { titel: "typo" });
    const found = checkChapter(pack, { traits, portraits }).filter((f) => f.level === "error");
    expect(found.map((f) => [f.file, f.path])).toEqual([["dispatch-*.json", "jobs[0].titel"]]);
  });

  it("is cross-checked by the content checker, too", () => {
    const pack = structuredClone(portHesperia2006);
    pack.dispatch!.jobs[0]!.host = "nobody";
    const found = checkChapter(pack, { traits, portraits }).filter((f) => f.level === "error");
    expect(found.map((f) => [f.file, f.path])).toEqual([["dispatch-*.json", "jobs[0].host"]]);
  });
});

describe("checking names", () => {
  it("accepts the test pack", () => {
    expect(errors(() => {})).toBe("");
  });

  it("knows people, places, pictures and portraits", () => {
    expect(errors((p) => p.days[0]!.team.push("eve"))).toContain(
      'days[0].team: Unknown person "eve"',
    );
    expect(errors((p) => (p.days[0]!.call!.from = "eve"))).toContain("days[0].call.from");
    expect(errors((p) => (p.visit[0]!.lines[0]![1]!.face = "eve"))).toContain(
      "visit[0].lines[0][1].face",
    );
    expect(errors((p) => (p.jobs[0]!.place = "moon"))).toContain(
      'jobs[0].place: Unknown place "moon"',
    );
    expect(errors((p) => (p.places["port"]!.picture = "moon"))).toContain("places.port.picture");
    expect(errors((p) => (p.people["ann"]!.portrait = "npc-moon"))).toContain(
      "people.ann.portrait",
    );
    expect(errors((p) => p.faces.push("player-0"))).toContain("faces");
  });

  it("knows the lines of the adviser's list that a stop of the visit is about", () => {
    expect(errors((p) => (p.visit[0]!.check = "plane"))).toBe("");
    expect(errors((p) => (p.visit[0]!.check = "boat"))).toContain(
      'visit[0].check: Unknown check "boat"',
    );
  });

  it("knows the things that can be seen in a scene, wherever they are named", () => {
    expect(errors((p) => (p.jobs[1]!.things = ["cake"]))).toBe("");
    expect(errors((p) => (p.jobs[1]!.things = ["crown"]))).toBe(
      'jobs[1].things: Unknown thing "crown"',
    );
    expect(errors((p) => (p.days[0]!.call!.things = ["crown"]))).toContain("days[0].call.things");
    expect(errors((p) => (p.days[0]!.evening[1]!.things = ["crown"]))).toContain(
      "days[0].evening[1].things",
    );
    expect(errors((p) => (p.visit[0]!.lines[0]![0]!.things = ["crown"]))).toContain(
      "visit[0].lines[0][0].things",
    );
    expect(errors((p) => (p.jobs[1]!.you!.answers[0]!.things = ["crown"]))).toContain(
      "jobs[1].you.answers[0].things",
    );
  });

  it("knows who is met in a result: a person of the cast, or nobody", () => {
    const met = (host: string) =>
      errors((p) => Object.assign(p.jobs[1]!.left, { host })) ||
      errors((p) => Object.assign(p.jobs[1]!.who["ann"]!, { host }));
    expect(met("cat")).toBe("");
    expect(met("")).toBe("");
    expect(met("eve")).toBe('jobs[1].left.host: Unknown person "eve"');
  });

  it("knows the jobs and refuses a second one with the same id", () => {
    expect(errors((p) => p.days[1]!.fresh.push("siesta"))).toContain(
      'days[1].fresh: Unknown job "siesta"',
    );
    expect(errors((p) => p.jobs.push(p.jobs[0]!))).toContain('Duplicate job "permit"');
    expect(warnings((p) => p.jobs.push({ ...p.jobs[0]!, id: "siesta" }))).toContain("on no day");
  });
});

describe("checking that every choice has an ending", () => {
  it("wants an entry for everybody who can be sent to a job", () => {
    expect(errors((p) => delete p.jobs[0]!.who["bob"])).toContain('jobs[0].who: Nothing for "bob"');
    expect(errors((p) => delete p.jobs[6]!.you)).toContain("jobs[6].you");
    // Cat is only there on Day 2, so a job of Day 1 can do without her.
    expect(errors((p) => delete p.jobs[0]!.who["cat"])).toBe("");
  });

  it("warns about words that nobody can ever see", () => {
    expect(warnings(() => {})).toContain('jobs[0].who.cat: "cat" is never there');
    expect(warnings((p) => delete p.jobs[0]!.who["cat"])).not.toContain("jobs[0].who");
  });

  it("wants a last variant without a condition, and nothing behind it", () => {
    expect(
      errors((p) => (p.jobs[0]!.left = [{ say: ["No."], got: "No", when: { goat: "hired" } }])),
    ).toContain("jobs[0].left: Nothing holds when");
    expect(
      errors((p) => {
        const list = p.jobs[5]!.who["ann"];
        if (Array.isArray(list)) list.reverse();
      }),
    ).toContain("jobs[5].who.ann[1]: Never reached");
  });

  it("wants at least two answers in every situation", () => {
    expect(errors((p) => (p.jobs[0]!.you!.answers[0]!.when = { goat: "hired" }))).toContain(
      "jobs[0].you.answers: Fewer than two answers",
    );
  });
});

describe("checking facts", () => {
  it("refuses a condition that can never hold", () => {
    expect(errors((p) => (p.jobs[3]!.when = { permit: "lost" }))).toContain(
      'jobs[3].when.permit: Nothing sets this to "lost"',
    );
    expect(errors((p) => (p.jobs[3]!.when = { permitt: "" }))).toContain("Nothing sets this");
    expect(errors((p) => (p.jobs[3]!.when = { day: "9" }))).toContain('"9"');
    expect(errors((p) => (p.jobs[3]!.when = { ready: "all" }))).toBe("");
  });

  it("warns about a choice that nothing remembers", () => {
    expect(
      warnings(
        (p) => ((p.days[0]!.call!.answers[0] as Answer).set = { goat: "hired", moon: "full" }),
      ),
    ).toContain("days[0].call.answers[0].set.moon: Nothing asks for this");
  });

  it("wants a line on the adviser's list for every value", () => {
    expect(errors((p) => delete p.checks[0]!.states["ship"])).toContain(
      'checks[0].states: Nothing for "ship"',
    );
    expect(errors((p) => delete p.checks[0]!.states[""])).toContain(
      'checks[0].states: Nothing for ""',
    );
  });
});

describe("checking the fax and the people in the city", () => {
  const bea = (p: DispatchPack) => p.contacts[0]!;
  const memory = (p: DispatchPack) => {
    const reply = bea(p).meetings[2]!.answers[0]!;
    return "more" in reply ? undefined! : reply.memory!;
  };

  it("knows the people, their places and the lines of the list they can help with", () => {
    expect(errors((p) => (bea(p).who = "eve"))).toContain('contacts[0].who: Unknown person "eve"');
    expect(errors((p) => (bea(p).place = "moon"))).toContain("contacts[0].place");
    expect(errors((p) => (bea(p).check = "boat"))).toContain(
      'contacts[0].check: Unknown check "boat"',
    );
    expect(errors((p) => p.contacts.push(bea(p)))).toContain('Duplicate meeting "bea-angry"');
  });

  it("knows who can remember something: only people who can be visited", () => {
    expect(errors((p) => (memory(p).who = "cat"))).toContain(
      'contacts[0].meetings[2].answers[0].memory.who: "cat" cannot be visited',
    );
  });

  it("wants a first meeting that needs nothing", () => {
    expect(errors((p) => (bea(p).meetings[2]!.when = { goat: "hired" }))).toContain(
      "contacts[0].meetings: Nothing for a first visit",
    );
  });

  it("knows which feelings somebody can have", () => {
    expect(errors((p) => (p.jobs[3]!.when = { "mood.dan": "good" }))).toBe("");
    expect(errors((p) => (p.jobs[3]!.when = { "mood.dan": "bad" }))).toContain(
      'jobs[3].when["mood.dan"]: Nothing sets this to "bad"',
    );
    expect(errors((p) => (p.jobs[3]!.when = { "mood.ann": "good" }))).toContain(
      "Nothing sets this",
    );
  });

  it("wants two answers also where a fact is not set yet, and after a talk has gone on", () => {
    expect(errors((p) => bea(p).meetings[1]!.answers.splice(1, 1))).toContain(
      'contacts[0].meetings[1].answers: Fewer than two answers when {"permit":"ok"}',
    );
    expect(
      errors((p) => {
        const turn = bea(p).meetings[2]!.answers[1]!;
        if ("more" in turn) turn.more.answers.pop();
      }),
    ).toContain("contacts[0].meetings[2].answers[1].more.answers: Fewer than two answers");
  });

  it("lets a slot of the fax machine stay empty, but hides no paper behind another one", () => {
    expect(errors((p) => p.days[1]!.faxes[0] && void 0)).toBe("");
    expect(
      errors((p) => {
        const slot = p.days[1]!.faxes[0];
        if (Array.isArray(slot)) slot.reverse();
      }),
    ).toContain("days[1].faxes[0][1]: Never reached");
    // Two papers in a row are not two variants of one.
    const paper = { from: "Capital", subject: "Hello", text: "Hello." };
    expect(errors((p) => (p.days[0]!.faxes = [paper, { ...paper }]))).toBe("");
  });

  it("counts the words of a fax, a memory and a story for the adviser", () => {
    const long = "word ".repeat(60).trim();
    const slot = (p: DispatchPack) => [p.days[1]!.faxes[0]!].flat()[0]!;
    expect(warnings((p) => (slot(p).text = long))).toContain("60 words (at most 45)");
    expect(warnings((p) => (slot(p).subject = long))).toContain("60 words (at most 6)");
    expect(warnings((p) => (memory(p).what = long))).toContain("60 words (at most 14)");
    expect(warnings((p) => (memory(p).tells!.text = long))).toContain("60 words (at most 32)");
    expect(warnings((p) => (bea(p).meetings[2]!.ask = { text: ["Yes.", long] }))).toContain(
      "contacts[0].meetings[2].ask.text[1]: 60 words (at most 32)",
    );
  });
});

describe("checking words", () => {
  it("warns about long texts and straight quotes", () => {
    const long = "word ".repeat(60);
    expect(warnings((p) => (p.jobs[0]!.text = long))).toContain("jobs[0].text: 60 words");
    expect(warnings((p) => (p.jobs[0]!.title = 'Say "yes"'))).toContain(
      "jobs[0].title: Straight quote",
    );
    expect(warnings((p) => (p.jobs[0]!.title = "Bako's plaque"))).toContain("Straight quote");
  });
});
