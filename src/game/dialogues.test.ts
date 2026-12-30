import { describe, expect, it } from "vitest";
import { busyAfter, isOpen, pickTopic, splitEffects, topicsFor } from "./dialogues";
import { campaign } from "./rules";

const at = (state: Partial<Parameters<typeof pickTopic>[1]> = {}) => ({
  day: 1,
  block: 0,
  storyFlags: [] as string[],
  completedEvents: [] as string[],
  pending: [],
  ...state,
});
/** Every topic somebody can raise in some block of the day, given what the player has seen. */
const raised = (npc: string, state: Partial<Parameters<typeof pickTopic>[1]> = {}) =>
  topicsFor(npc)
    .filter((topic) => isOpen(topic, at(state)))
    .map((topic) => topic.id);

describe("nobody talks about something the player cannot know yet", () => {
  it("Mira introduces herself first and keeps the photo map until the port project is known", () => {
    expect(raised("port-officer")).toEqual(["hello"]);
    expect(pickTopic("port-officer", at({ storyFlags: ["dialogue:port-officer:hello"] }))).toBe(
      undefined,
    );
    expect(raised("port-officer", { storyFlags: ["dialogue:press:port-background"] })).toContain(
      "routes",
    );
    expect(raised("port-officer", { day: 2, completedEvents: ["eu-clean-port"] })).toEqual([
      "hello",
      "routes",
      "crews",
    ]);
    // On Day 4 Capital itself asks for a word with her about the port.
    expect(raised("port-officer", { day: 3 })).toEqual(["hello"]);
    expect(raised("port-officer", { day: 4 })).toContain("routes");
  });
  it("the biscuits come up only after the meeting about the biscuits", () => {
    expect(raised("ketu", { day: 5 })).not.toContain("cookies");
    expect(raised("eu", { day: 5 })).not.toContain("cookies");
    const after = { day: 5, completedEvents: ["eu-budget-share-meeting"] };
    expect(raised("ketu", after)).toContain("cookies");
    expect(raised("eu", after)).toContain("cookies");
  });
  it("Celeste no longer proposes the port project once it has been decided", () => {
    expect(raised("eu")).toContain("team-europe");
    expect(raised("eu", { day: 2, completedEvents: ["eu-clean-port"] })).not.toContain(
      "team-europe",
    );
  });
  it("an evening talk is not repeated as a conversation in the office", () => {
    expect(raised("sola")).not.toContain("translator");
    expect(raised("sola", { day: 2 })).toContain("translator");
    expect(raised("sola", { day: 2, storyFlags: ["evening:1:sola"] })).not.toContain("translator");
  });
  it("nobody runs out of things to say because of it", () => {
    for (const c of campaign().characters)
      expect(raised(c.id, { day: 15 }).length, c.id).toBeGreaterThan(0);
  });
});

describe("character dialogues", () => {
  it("every character has their own topics", () => {
    for (const c of campaign().characters) expect(topicsFor(c.id).length).toBeGreaterThanOrEqual(2);
  });
  it("no two characters open with the same line", () => {
    const lines = campaign().characters.flatMap((c) =>
      topicsFor(c.id).map((t) => t.nodes[t.start]?.text),
    );
    expect(new Set(lines).size).toBe(lines.length);
  });
  it("finished topics are skipped while others remain", () => {
    const [a, b] = topicsFor("pavel") as [import("./dialogues").Topic, import("./dialogues").Topic];
    for (let block = 0; block < 4; block++)
      expect(pickTopic("pavel", at({ block, storyFlags: [`dialogue:pavel:${a.id}`] }))?.id).toBe(
        b.id,
      );
  });
  it("every topic frames the scene before the spoken line", () => {
    for (const character of campaign().characters)
      for (const topic of topicsFor(character.id))
        expect(topic.context?.length).toBeGreaterThan(20);
  });
  it("follow-up questions are free", () => {
    const followUp = topicsFor("anselm")[0]!.nodes["a"]!.choices.find((choice) => choice.next)!;
    expect(busyAfter(followUp, "anselm")).toBeUndefined();
  });
  it("routine replies are free", () => {
    const routine = topicsFor("anselm")[0]!.nodes["a"]!.choices.find(
      (choice) => choice.label === "Suggest the speech needs a stronger plot",
    )!;
    expect(busyAfter(routine, "anselm")).toBeUndefined();
  });
  it("work that follows from an answer takes the time of whoever does it", () => {
    const action = topicsFor("anselm")[0]!.nodes["a"]!.choices.find((choice) => choice.dp === 1)!;
    expect(busyAfter(action, "anselm")).toBe("anselm");
    const wave = topicsFor("ines")
      .flatMap((topic) => Object.values(topic.nodes).flatMap((node) => node.choices))
      .find((choice) => choice.label.startsWith("Send Maxim to wave"))!;
    expect(busyAfter(wave, "ines")).toBe("maxim");
  });
  it("money in a dialogue becomes a cash cost", () => {
    expect(splitEffects({ money: -400, goodwill: 2 })).toEqual({
      meters: { goodwill: 2 },
      energy: 0,
      cash: 400,
    });
  });
});
