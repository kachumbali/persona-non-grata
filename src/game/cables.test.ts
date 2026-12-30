import { describe, expect, it } from "vitest";
import { activeChapter } from "./chapters";
import { FOUND_OUT, foundOut, topicsOf, writeCable, type CableTopic } from "./cables";

const data = activeChapter().cables!;
const entry = { day: 2, title: "Get the landing permit", who: "sola", got: "A permit", c: 1, o: 0 };
const job = (title: string) => (title === "Get the landing permit" ? "permit" : undefined);
const topic = (bad: boolean): CableTopic => ({ id: "x", title: "X", plain: "p", shine: "s", bad });

describe("the cable to Capital", () => {
  it("offers what happened today, as it was and as it could sound", () => {
    const topics = topicsOf(data, [entry, { ...entry, day: 1 }], 2, job);
    expect(topics).toHaveLength(1);
    expect(topics[0]).toMatchObject({
      title: "Get the landing permit",
      plain: "Get the landing permit. Result: A permit.",
      shine: "The Foreign Ministry signed everything with a smile.",
      bad: false,
    });
  });

  it("knows when something went wrong", () => {
    const bad = topicsOf(data, [{ ...entry, c: -1 }], 2, job);
    const nobody = topicsOf(data, [{ ...entry, who: null }], 2, job);
    expect([bad[0]!.bad, nobody[0]!.bad]).toEqual([true, true]);
  });

  it("has something to say about other matters and about a quiet day", () => {
    const other = topicsOf(data, [{ ...entry, title: "Lunch" }], 2, job);
    expect(other[0]!.shine).toBe("“Lunch” was a complete success.");
    expect(topicsOf(data, [], 2, job).map((t) => t.title)).toEqual(["A quiet day"]);
  });

  it("is believed, and a success that was none is found out two days later", () => {
    const plain = writeCable(data, topic(true), "plain", 1, 0);
    expect(plain).toMatchObject({ hq: 2, due: null });
    expect(writeCable(data, topic(false), "plain", 1, 0).hq).toBe(1);
    const shine = writeCable(data, topic(true), "shine", 1, 0);
    expect(shine).toMatchObject({ hq: 3, due: 3 });
    expect(FOUND_OUT).toBe(-7);
    expect(foundOut([shine, plain], 3)).toEqual([shine]);
    expect(foundOut([shine], 2)).toEqual([]);
    expect(writeCable(data, topic(false), "shine", 1, 0).due).toBeNull();
  });

  it("is only checked sometimes after the adviser has been here", () => {
    const dues = Array.from({ length: 10 }, (_, day) =>
      writeCable(data, topic(true), "shine", day + 4, 23),
    ).map((cable) => cable.due !== null);
    expect(new Set(dues).size).toBe(2);
  });
});
