import { beforeEach, describe, expect, it } from "vitest";
import { staffState, staffStates } from "./staff";
import { useGame } from "./store";

const g = () => useGame.getState();
const state = (id: string) => staffState(g(), id)!;

beforeEach(() => {
  g().start({ title: "Mx", name: "Tester", portrait: "diplomat-1", bio: "", traits: [] });
  g().arrive([]);
});

describe("what a colleague can still do in this part of the day", () => {
  it("shows the points that routine work leaves over", () => {
    const states = staffStates(g());
    expect(states).toHaveLength(9);
    const free = states.filter((s) => s.kind === "free");
    const busy = states.filter((s) => s.kind === "busy");
    expect(free.length + busy.length).toBe(9);
    expect(free[0]).toMatchObject({ free: 1, total: 2, word: "1 of 2 free" });
    expect(busy[0]).toMatchObject({ free: 0, total: 2, word: "Busy" });
    expect(busy[0]!.detail).toMatch(/^Routine work: /);
  });
  it("says that somebody is on a job, and which one", () => {
    expect(g().sendTeam("permit", "sola")).toBe(true);
    expect(state("sola")).toMatchObject({ kind: "job", free: 0, word: "On a job" });
    expect(state("sola").detail).toContain("Get the landing permit");
  });
  it("names the task that takes the points", () => {
    const id = staffStates(g()).find((s) => s.kind === "free")!.id;
    const task = { kind: "dialogue", source: "The seating plan", text: "", effects: {} } as const;
    useGame.setState({ pending: [{ ...task, id: "x", timeCost: 1, worker: id }] });
    expect(state(id)).toMatchObject({ kind: "busy", free: 0 });
    expect(state(id).detail).toContain("The seating plan");
  });
  it("knows that the evening is free time", () => {
    useGame.setState({ block: 3 });
    expect(state("sola")).toMatchObject({ kind: "off", free: 0, word: "Off duty" });
  });
  it("has nothing to say about people who do not work for the embassy", () => {
    expect(staffState(g(), "protocol")).toBeNull();
  });
});
