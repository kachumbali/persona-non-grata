import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  registerChapter,
  setActiveChapter,
  DEFAULT_CHAPTER_ID,
  portHesperia2006,
} from "../chapters";
import { fixture } from "./fixture";
import type { DispatchState } from "./rules";

const KEY = "persona-non-grata-dispatch";
const saved = () => JSON.parse(localStorage.getItem(KEY)!) as { state: { game: DispatchState } };

/** The store reads the browser storage once, when it is made: make a fresh one, as a reload does. */
async function reload() {
  vi.resetModules();
  const chapters = await import("../chapters");
  chapters.registerChapter({ ...chapters.portHesperia2006, dispatch: fixture() });
  return (await import("./store")).useDispatch;
}

beforeEach(() => {
  localStorage.clear();
  registerChapter(portHesperia2006);
  setActiveChapter(DEFAULT_CHAPTER_ID);
});

describe("the saved game of the new form", () => {
  it("starts with nobody chosen and nothing to continue", async () => {
    const store = await reload();
    expect(store.getState().game).toMatchObject({ phase: "who", day: 1 });
    expect(store.getState().started()).toBe(false);
  });

  it("plays through its actions and saves every step", async () => {
    const store = await reload();
    store.getState().choose("diplomat-1");
    store.getState().begin();
    store.getState().send("permit", "ann");
    expect(saved().state.game.sent).toEqual({ permit: "ann" });
    store.getState().startDay();
    store.getState().next();
    store.getState().answer(0);
    expect(saved().state.game).toMatchObject({ phase: "steps", facts: { goat: "hired" } });
    expect(store.getState().started()).toBe(true);
  });

  it("shows the same scene again after a reload, without applying it twice", async () => {
    let store = await reload();
    store.getState().choose("diplomat-1");
    store.getState().begin();
    store.getState().send("permit", "bob");
    store.getState().startDay();
    const before = store.getState().game;
    store = await reload();
    expect(store.getState().game).toEqual(before);
    expect(store.getState().game.o).toBe(4);
  });

  it("starts again from Day 1 and remembers the scenes and tips already seen", async () => {
    const store = await reload();
    store.getState().choose("diplomat-1");
    store.getState().begin();
    store.getState().dismissTip("town");
    store.getState().send("permit", "bob");
    store.getState().startDay();
    store.getState().restart();
    expect(store.getState().game).toMatchObject({ phase: "who", day: 1, o: 5, facts: {} });
    expect(store.getState().game.seen).toEqual(["permit/bob/0"]);
    expect(store.getState().tips).toEqual(["town"]);
  });

  it.each([
    ["text that is not JSON", "{oops"],
    ["a game without its fields", JSON.stringify({ state: { game: { day: 1 } }, version: 1 })],
  ])("starts a new game when the save holds %s", async (_, text) => {
    localStorage.setItem(KEY, text);
    const store = await reload();
    expect(store.getState().game).toMatchObject({ phase: "who", day: 1 });
  });

  it("starts a new game when the save names a job that no longer exists", async () => {
    let store = await reload();
    store.getState().choose("diplomat-1");
    store.getState().begin();
    const file = saved();
    file.state.game.jobs = ["permit", "gone"];
    localStorage.setItem(KEY, JSON.stringify(file));
    store = await reload();
    expect(store.getState().game.phase).toBe("who");
  });

  it("starts a new game when the saved scene is in a place that no longer exists", async () => {
    let store = await reload();
    store.getState().choose("diplomat-1");
    store.getState().begin();
    store.getState().send("permit", "ann");
    store.getState().startDay();
    const file = saved();
    file.state.game.now!.place = "gone";
    localStorage.setItem(KEY, JSON.stringify(file));
    store = await reload();
    expect(store.getState().game.phase).toBe("who");
  });

  it("does not touch the save slots of the old form", async () => {
    localStorage.setItem("persona-non-grata-slots", "slots");
    const store = await reload();
    store.getState().choose("diplomat-1");
    store.getState().restart();
    expect(localStorage.getItem("persona-non-grata-slots")).toBe("slots");
  });
});
