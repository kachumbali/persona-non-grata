import { beforeEach, describe, expect, it } from "vitest";
import { playerTime } from "./economy";
import { hospitalityScene, socialTrust, type PendingDecision } from "./rules";
import { useGame } from "./store";

const character = { title: "Mx", name: "Test", portrait: "diplomat-1", bio: "", traits: [] };

beforeEach(() => useGame.getState().start(character));

describe("authored hospitality", () => {
  it.each([
    { guest: "ketu", completion: "outing-ketu-followup" },
    { guest: "pavel", completion: "outing-pavel-followup" },
    { guest: "journalist", completion: "outing-ruth-followup" },
  ])(
    "gives $guest a remembered second outing, then returns to ordinary hospitality",
    ({ guest, completion }) => {
      const first = hospitalityScene(guest, "local", []);
      expect(first?.scene.stage).toBe("first");
      expect(first?.context).toContain("Auntie’s Courtyard");
      const reply = first?.scene.choices[0];
      expect(reply?.flag).toBeTruthy();

      const followup = hospitalityScene(guest, "local", [
        `social:${guest}`,
        reply?.flag ?? "missing",
      ]);
      expect(followup?.scene.stage).toBe("followup");
      expect(followup?.scene.completionFlag).toBe(completion);
      expect(followup?.text).toBe(
        followup?.scene.variants?.find((variant) => variant.requiresFlag === reply?.flag)?.text,
      );

      expect(
        hospitalityScene(guest, "local", [`social:${guest}`, reply?.flag ?? "missing", completion]),
      ).toBeUndefined();
    },
  );

  it.each([
    { guest: "ketu", flag: "menu-garlic", words: "You told me to cook" },
    { guest: "pavel", flag: "pavel-ministers-temporary", words: "temporarily ministerial" },
    { guest: "journalist", flag: "ruth-expense-claim", words: "its own paragraph" },
  ])(
    "lets an earlier office conversation change $guest's first outing",
    ({ guest, flag, words }) => {
      expect(hospitalityScene(guest, "classic", [flag])?.text).toContain(words);
    },
  );

  it("uses a default follow-up for an old save with no first-reply flag", () => {
    const view = hospitalityScene("pavel", "classic", ["social:pavel"]);
    expect(view?.text).toBe(view?.scene.text);
  });

  it("resolves the authored reply once with the existing social DP and trust", () => {
    const view = hospitalityScene("ketu", "local", []);
    const reply = view?.scene.choices[2];
    if (!view || !reply) throw new Error("Missing Ketu hospitality fixture");
    const beforeTrust = useGame.getState().colleagues["ketu"]?.trust ?? 0;
    const decision: PendingDecision = {
      id: "social",
      kind: "social",
      source: "Coffee",
      text: "Replaced from the authored scene",
      effects: {},
      worker: "ketu",
      venue: "local",
      cashCost: 30,
      timeCost: 1,
      trust: socialTrust("ketu", "local", false),
      socialScene: { scene: view.scene.id, choice: reply.id },
    };
    expect(useGame.getState().queue(decision)).toBe(true);
    const queued = useGame.getState().pending[0];
    expect(queued?.text).toContain(reply.result);
    expect(playerTime(queued!)).toBe(1);

    useGame.getState().advance();
    const state = useGame.getState();
    expect(state.storyFlags).toContain(reply.flag);
    expect(state.storyFlags).toContain("social:ketu");
    expect(state.report.some((entry) => entry.text.includes(reply.result))).toBe(true);
    expect(state.colleagues["ketu"]?.trust).toBe(beforeTrust + 6);
  });

  it("rejects a reply from a scene that is no longer available", () => {
    const first = hospitalityScene("pavel", "classic", []);
    const reply = first?.scene.choices[0];
    if (!first || !reply) throw new Error("Missing Pavel hospitality fixture");
    useGame.setState({ storyFlags: ["social:pavel"] });
    expect(
      useGame.getState().queue({
        id: "social",
        kind: "social",
        source: "Lunch",
        text: "",
        effects: {},
        worker: "pavel",
        venue: "classic",
        timeCost: 2,
        socialScene: { scene: first.scene.id, choice: reply.id },
      }),
    ).toBe(false);
    expect(useGame.getState().planError).toContain("Choose the reply again");
  });
});
