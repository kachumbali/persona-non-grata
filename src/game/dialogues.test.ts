import { describe, expect, it } from "vitest";
import { conversationDp, pickTopic, splitEffects, topicsFor } from "./dialogues";
import { campaign } from "./rules";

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
      expect(pickTopic("pavel", 1, block, [`pavel:${a.id}`])?.id).toBe(b.id);
  });
  it("every topic frames the scene before the spoken line", () => {
    for (const character of campaign().characters)
      for (const topic of topicsFor(character.id))
        expect(topic.context?.length).toBeGreaterThan(20);
  });
  it("follow-up questions are free", () => {
    const followUp = topicsFor("anselm")[0]!.nodes["a"]!.choices.find((choice) => choice.next)!;
    expect(conversationDp(followUp)).toBe(0);
  });
  it("routine replies are free", () => {
    const routine = topicsFor("anselm")[0]!.nodes["a"]!.choices.find(
      (choice) => choice.label === "Suggest the speech needs a stronger plot",
    )!;
    expect(conversationDp(routine)).toBe(0);
  });
  it("practical dialogue commitments cost one DP", () => {
    const action = topicsFor("anselm")[0]!.nodes["a"]!.choices.find((choice) => choice.dp === 1)!;
    expect(conversationDp(action)).toBe(1);
  });
  it("money in a dialogue becomes a cash cost", () => {
    expect(splitEffects({ money: -400, goodwill: 2 })).toEqual({
      meters: { goodwill: 2 },
      energy: 0,
      cash: 400,
    });
  });
});
