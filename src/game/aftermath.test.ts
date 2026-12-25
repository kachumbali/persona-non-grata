import { beforeEach, describe, expect, it } from "vitest";
import { describeConsequences, dueAftermaths } from "./aftermath";
import { isLegacyFlag } from "./career";
import { activeChapter } from "./chapters";
import { checkChapter } from "./content-check";
import portraits from "./data/portraits.json";
import traits from "./data/traits.json";
import { idleLine, missionPointer, pickTopic, topicsFor, type TalkChoice } from "./dialogues";
import { addGroundwork, groundworkDp, hasGroundwork } from "./groundwork";
import { campaign, emails } from "./rules";
import { createRng } from "./sim/rng";
import { Player, createTracker } from "./sim/player";
import { careful } from "./sim/bots";
import { checkQueue, useGame } from "./store";

const character = { title: "Mx", name: "Tester", portrait: "diplomat-1", bio: "", traits: [] };
const quiet = () => ({
  events: [],
  handled: Object.fromEntries(emails().map((email) => [email.id, "reply"])),
});
const work = (timeCost: number, extra = {}) => ({
  id: "player-work",
  kind: "work" as const,
  task: "programme",
  step: "first-draft",
  source: "You",
  text: "Done.",
  effects: {},
  playerSlot: true,
  timeCost,
  ...extra,
});
const conversation = (extra = {}) => ({
  id: "conversation-maxim-checklist",
  kind: "dialogue" as const,
  source: "Conversation with Maxim",
  text: "Noted.",
  effects: {},
  worker: "maxim",
  dialogueTopic: "maxim:checklist",
  timeCost: 0,
  ...extra,
});
const flags = () => useGame.getState().storyFlags;
/** End blocks until the given day begins. */
const until = (day: number) => {
  while (useGame.getState().day < day && !useGame.getState().ending) {
    useGame.setState(quiet());
    useGame.getState().advance();
  }
};

beforeEach(() => {
  useGame.getState().start(character);
  useGame.setState(quiet());
});

describe("groundwork", () => {
  const prepare = () => {
    useGame
      .getState()
      .queue(conversation({ groundwork: { task: "programme", step: "first-draft" } }));
    useGame.getState().advance();
    useGame.setState(quiet());
  };

  it("takes one DP off the step done in person, whatever the screen claims", () => {
    prepare();
    expect(flags()).toContain("groundwork:programme.first-draft");
    for (const claimed of [2, 1]) {
      const plan = checkQueue(useGame.getState(), work(claimed)).plan!;
      expect(plan[0]!.timeCost).toBe(1);
    }
    const delegated = checkQueue(
      useGame.getState(),
      work(0, { id: "work-anselm", worker: "anselm", playerSlot: false, overload: true }),
    ).plan!;
    expect(delegated[0]!.timeCost).toBe(0);
    expect(groundworkDp(1, flags(), "programme", "first-draft")).toBe(1);
  });

  it("is the same figure in the simulator", () => {
    const player = new Player(
      createRng(1),
      { botId: careful.id, traitBias: 0 } as never,
      createTracker(),
    );
    expect(player.stepDp("programme")).toBe(2);
    prepare();
    expect(player.stepDp("programme")).toBe(1);
  });

  it("is used up when the step is done", () => {
    prepare();
    useGame.getState().queue(work(2));
    useGame.getState().advance();
    expect(useGame.getState().missionSteps["programme"]).toContain("first-draft");
    expect(hasGroundwork(flags(), "programme", "first-draft")).toBe(false);
    expect(flags().some((flag) => flag.startsWith("groundwork"))).toBe(false);
  });

  it("is kept for a reopening when the step is already done", () => {
    useGame.setState({ missionSteps: { programme: ["first-draft"] } });
    prepare();
    expect(hasGroundwork(flags(), "programme", "first-draft")).toBe(true);
    expect(
      useGame
        .getState()
        .report.map((entry) => entry.text)
        .join(" "),
    ).toContain("already done");
  });

  it("does not stack and never becomes career legacy", () => {
    const list: string[] = [];
    addGroundwork(list, { task: "a", step: "b" }, "maxim");
    addGroundwork(list, { task: "a", step: "b" }, "pavel");
    expect(list).toEqual(["groundwork:a.b", "groundwork-by:a.b:maxim"]);
    expect([...list, "aftermath:x"].filter(isLegacyFlag)).toEqual([]);
  });
});

describe("aftermaths", () => {
  const item = () => activeChapter().aftermaths!.find((a) => a.flag === "klaus-manuscript")!;
  const arrivals = () =>
    useGame.getState().goodwillHistory.filter((entry) => entry.source === item().source);

  beforeEach(() => {
    useGame.setState({ storyFlags: [item().flag], storyFlagDays: { [item().flag]: 1 } });
  });

  it("arrives once, at the start of the day it is due, after a save and load", () => {
    expect(dueAftermaths([item()], flags(), { [item().flag]: 1 }, item().days)).toEqual([]);
    const trust = useGame.getState().colleagues["eu-germany"]!.trust;
    until(item().days);
    expect(arrivals()).toHaveLength(0);
    const { partialize, merge } = useGame.persist.getOptions();
    const saved = JSON.parse(JSON.stringify(partialize!(useGame.getState())));
    useGame.getState().reset();
    useGame.setState(merge!(saved, useGame.getState()));
    until(1 + item().days);
    expect(arrivals()).toHaveLength(1);
    expect(arrivals()[0]!.day).toBe(1 + item().days);
    expect(useGame.getState().report.some((entry) => entry.text.startsWith(item().text))).toBe(
      true,
    );
    expect(useGame.getState().colleagues["eu-germany"]!.trust).toBeGreaterThan(trust);
    until(3 + item().days);
    expect(arrivals()).toHaveLength(1);
  });

  it("does not arrive after an ending", () => {
    until(item().days);
    useGame.setState({ meters: { ...useGame.getState().meters, confidence: 0 } });
    until(1 + item().days);
    expect(useGame.getState().ending).toBeTruthy();
    expect(arrivals()).toHaveLength(0);
  });
});

describe("every reply matters", () => {
  const check = (pack = activeChapter()) =>
    checkChapter(pack, { traits, portraits }).filter((finding) => finding.level === "error");

  it("leaves something behind for every ungated final choice", () => {
    expect(check()).toEqual([]);
  });

  it("is enforced by the content checker", () => {
    const pack = structuredClone(activeChapter());
    delete pack.dialogues["maxim"]![0]!.nodes["a"]!.choices[1]!.flag;
    pack.aftermaths!.push({ flag: "nobody-sets-this", days: 1, source: "X", text: "Y." });
    const messages = check(pack).map((finding) => finding.message);
    expect(messages.some((text) => text.includes("no lasting consequence"))).toBe(true);
    expect(messages.some((text) => text.includes('"nobody-sets-this" is read but never set'))).toBe(
      true,
    );
  });

  it("says what a reply changes without saying what comes later", () => {
    const choice = topicsFor("maxim")[0]!.nodes["a"]!.choices[1] as TalkChoice;
    const lines = describeConsequences(choice, "maxim");
    expect(lines).toContain("Maxim will remember this");
    expect(lines.join(" ")).toContain("Maxim trusts you more");
    const later = activeChapter().aftermaths!.find((a) => a.flag === choice.flag)!;
    expect(lines.join(" ")).not.toContain(later.text);
  });
});

describe("no repeated topics", () => {
  it("has small talk for every character, warm or cool, and no old topic", () => {
    for (const person of campaign().characters) {
      const storyFlags = topicsFor(person.id).map((topic) => `dialogue:${person.id}:${topic.id}`);
      const now = { day: 3, block: 1, storyFlags, completedEvents: [], pending: [] };
      expect(pickTopic(person.id, now)).toBeUndefined();
      expect(idleLine(person.id, 60)).toBeTruthy();
      expect(idleLine(person.id, 40)).not.toBe(idleLine(person.id, 60));
    }
  });

  it("points to what the person can do for the mission now", () => {
    expect(missionPointer("anselm", useGame.getState())).toContain("programme draft");
    expect(missionPointer("journalist", useGame.getState())).toBeUndefined();
  });
});
