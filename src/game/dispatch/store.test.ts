import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  registerChapter,
  setActiveChapter,
  DEFAULT_CHAPTER_ID,
  portHesperia2006,
} from "../chapters";
import { fixture } from "./fixture";
import type { DispatchState } from "./rules";
import type { DispatchPack } from "./types";

const KEY = "persona-non-grata-dispatch";
const saved = () => JSON.parse(localStorage.getItem(KEY)!) as { state: { game: DispatchState } };

/** The store reads the browser storage once, when it is made: make a fresh one, as a reload does. */
async function reload(change: (pack: DispatchPack) => void = () => {}) {
  vi.resetModules();
  const chapters = await import("../chapters");
  const dispatch = fixture();
  change(dispatch);
  chapters.registerChapter({ ...chapters.portHesperia2006, dispatch });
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

  it("saves the paper on the desk, where the player goes and what people remember", async () => {
    const early = (pack: DispatchPack) => {
      const day = pack.days[0]!;
      day.you = 1;
      day.faxes = [
        {
          from: "Capital",
          subject: "Hello",
          text: "Who are you?",
          answers: [
            { say: "The boss.", then: "Good.", got: "A boss" },
            { say: "Nobody.", then: "Bad.", got: "Nobody" },
          ],
        },
      ];
    };
    let store = await reload(early);
    const same = async () => {
      const before = store.getState().game;
      store = await reload(early);
      expect(store.getState().game).toEqual(before);
    };
    store.getState().choose("diplomat-1");
    store.getState().begin();
    expect(store.getState().game.now?.fax?.text).toBe("Who are you?");
    await same();
    store.getState().answer(1);
    await same();
    store.getState().next();
    store.getState().send("permit", "ann");
    store.getState().toYou();
    store.getState().go({ kind: "person", id: "bea" });
    expect(saved().state.game).toMatchObject({ phase: "you", trips: [{ id: "bea" }] });
    await same();
    store.getState().toTeam();
    expect(store.getState().game.phase).toBe("town");
    store.getState().toYou();
    store.getState().startDay();
    store.getState().next();
    // The phone rings first, then comes the visit.
    store.getState().answer(0);
    store.getState().next();
    store.getState().answer(1);
    expect(store.getState().game.path).toEqual([1]);
    await same();
    store.getState().answer(0);
    expect(saved().state.game.memories).toMatchObject([
      { who: "bea", what: "You took her chair." },
    ]);
    await same();
  });

  it("starts a new game when a planned visit or a paper no longer exists", async () => {
    const day = (pack: DispatchPack) => void (pack.days[0]!.you = 1);
    const broken = async (change: (game: DispatchState) => void) => {
      localStorage.clear();
      let store = await reload(day);
      store.getState().choose("diplomat-1");
      store.getState().begin();
      store.getState().send("permit", "ann");
      store.getState().toYou();
      store.getState().go({ kind: "person", id: "bea" });
      store.getState().startDay();
      const file = saved();
      change(file.state.game);
      localStorage.setItem(KEY, JSON.stringify(file));
      store = await reload(day);
      return store.getState().game.phase;
    };
    expect(await broken(() => {})).toBe("steps");
    expect(
      await broken((game) => (game.steps[1] = { kind: "meet", who: "bea", meeting: "gone" })),
    ).toBe("who");
    expect(await broken((game) => (game.trips = [{ kind: "person", id: "gone" }]))).toBe("who");
    expect(await broken((game) => Object.assign(game, { phase: "fax", fax: 3 }))).toBe("who");
    expect(await broken((game) => (game.memories = [{ day: 1, who: "gone", what: "?" }]))).toBe(
      "who",
    );
  });

  it("does not touch the save slots of the old form", async () => {
    localStorage.setItem("persona-non-grata-slots", "slots");
    const store = await reload();
    store.getState().choose("diplomat-1");
    store.getState().restart();
    expect(localStorage.getItem("persona-non-grata-slots")).toBe("slots");
  });
});
