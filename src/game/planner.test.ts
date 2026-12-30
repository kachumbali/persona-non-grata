import { beforeEach, describe, expect, it } from "vitest";
import { activeChapter } from "./chapters";
import { plannerEntries } from "./planner";
import type { PendingDecision } from "./rules";
import { useGame, type GameState } from "./store";

const chapter = activeChapter();
const plan = (id: string, more: Partial<PendingDecision> = {}): PendingDecision => ({
  id,
  kind: "work",
  source: id,
  text: "",
  effects: {},
  timeCost: 1,
  ...more,
});
const entries = (state: Partial<GameState> = {}) => {
  useGame.setState({ events: [], ...state });
  return plannerEntries(useGame.getState(), chapter);
};
beforeEach(() =>
  useGame
    .getState()
    .start({ title: "Mx", name: "Test", portrait: "diplomat-1", bio: "", traits: [] }),
);

describe("what stands in the calendar", () => {
  it("gives every kind of thing its colour", () => {
    const list = entries({
      block: 1,
      pending: [
        plan("travel-0-bar", { source: "Travel to the bar", location: "bar" }),
        plan("rest"),
        plan("work-self", { task: "clearance", step: "note-verbale" }),
        plan("mail", { kind: "email" }),
        plan("talk", { kind: "dialogue", worker: "sola", timeCost: 0 }),
        plan("social", { kind: "social", worker: "ines", venue: "local" }),
      ],
    });
    const cat = (id: string) => list.find((e) => e.id === `plan-1-1-${id}`)?.cat;
    expect(cat("travel-0-bar")).toBe("travel");
    expect(cat("rest")).toBe("own");
    expect(cat("work-self")).toBe("visit");
    expect(cat("mail")).toBe("mail");
    expect(cat("talk")).toBe("talk");
    expect(cat("social")).toBe("meal");
  });
  it("puts the work of colleagues in the column of the team", () => {
    const list = entries({
      pending: [plan("work-sola", { worker: "sola", timeCost: 0, source: "Sola · Papers" })],
    });
    expect(list.find((e) => e.id === "plan-1-0-work-sola")).toMatchObject({
      column: "team",
      face: "sola",
      dp: 2,
    });
  });
  it("keeps what was done earlier today and yesterday", () => {
    const list = entries({
      day: 2,
      block: 1,
      todayPlans: { 0: [plan("a")] },
      yesterday: { 3: [plan("b")] },
    });
    expect(list.find((e) => e.id === "plan-2-0-a")).toMatchObject({ state: "past", block: 0 });
    expect(list.find((e) => e.id === "plan-1-3-b")).toMatchObject({ state: "past", day: 1 });
    expect(list.find((e) => e.id === "plan-2-0-a")?.removable).toBeFalsy();
  });
  it("shows arranged meals, and suggestions that wait for a yes", () => {
    const o = { id: 1, guest: "sola", venue: "local", by: "call" as const, reply: "" };
    const list = entries({
      outings: [
        { ...o, day: 1, block: 1, state: "agreed" },
        { ...o, id: 2, guest: "ines", day: 2, block: 3, state: "offer" },
        { ...o, id: 3, guest: "ketu", day: 2, block: 1, state: "off" },
      ],
    });
    expect(list.find((e) => e.id === "meal-1")).toMatchObject({
      cat: "meal",
      day: 1,
      block: 1,
      dp: 2,
      state: "fixed",
    });
    expect(list.find((e) => e.id === "meal-2")?.state).toBe("open");
    expect(list.some((e) => e.id === "meal-3")).toBe(false);
  });
  it("counts the mail in one line instead of a list", () => {
    const mail = entries({ day: 1, block: 1 }).filter((e) => e.id === "mail");
    expect(mail).toHaveLength(1);
    expect(mail[0]?.title).toMatch(/^\d+ letters? to answer/);
  });
  it("knows the invitations ahead, and the arrival of the Minister", () => {
    const invitation = chapter.invitations[0]!;
    const list = entries({ day: invitation.announceDay });
    expect(list.find((e) => e.id === invitation.id)).toMatchObject({
      cat: "invitation",
      day: invitation.day,
      invitation: invitation.id,
    });
    expect(list.find((e) => e.id === "arrival")?.day).toBe(chapter.manifest.days);
  });
});
