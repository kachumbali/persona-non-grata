import { beforeEach, describe, expect, it } from "vitest";
import {
  availableFunds,
  baselineTime,
  initialEconomy,
  participantTime,
  playerCapacity,
  validatePlan,
} from "./economy";
import { emails, type PendingDecision } from "./rules";
import { useGame } from "./store";

const action = (id: string, overrides: Partial<PendingDecision> = {}): PendingDecision => ({
  id,
  kind: "work",
  source: id,
  text: id,
  effects: {},
  timeCost: 1,
  ...overrides,
});
beforeEach(() => {
  useGame
    .getState()
    .start({ title: "Dr", name: "Economist", portrait: "diplomat-1", bio: "", traits: [] });
  useGame.setState({
    events: [],
    handled: Object.fromEntries(emails().map((e) => [e.id, "reply"])),
  });
});
describe("Chapter 1 time and money", () => {
  it("reserves money for the visit and the most expensive mission routes", () => {
    expect(initialEconomy().funds).toBe(10000);
    expect(initialEconomy().ringFence).toBe(5500);
    expect(initialEconomy().missionReserve).toBe(1900);
    expect(availableFunds(initialEconomy(), [])).toBe(2600);
  });
  it("travelling across town costs 1 DP and stops when DP run out", () => {
    const g = () => useGame.getState();
    expect(g().move("ministry")).toBe(true);
    expect(g().location).toBe("ministry");
    expect(g().move("eu")).toBe(true);
    expect(g().move("bar")).toBe(true);
    expect(g().move("un")).toBe(true);
    expect(g().move("embassy")).toBe(false);
    expect(g().location).toBe("un");
  });
  it("allows four 1-DP actions but rejects a fifth", () => {
    const q = useGame.getState().queue;
    expect(q(action("a"))).toBe(true);
    expect(q(action("b", { kind: "email" }))).toBe(true);
    expect(q(action("c", { kind: "social" }))).toBe(true);
    expect(q(action("d"))).toBe(true);
    expect(q(action("e"))).toBe(false);
    expect(useGame.getState().block).toBe(0);
  });
  it("adjusts the player's capacity for stamina, fatigue and alcohol tolerance", () => {
    expect(playerCapacity({ traits: [] }, 80, 75, 0).total).toBe(4);
    expect(playerCapacity({ traits: ["punctual"] }, 80, 75, 0).total).toBe(5);
    expect(playerCapacity({ traits: ["sideevents"] }, 20, 20, 2).total).toBe(2);
    expect(playerCapacity({ traits: [] }, 80, 75, 2).total).toBe(3);
    expect(playerCapacity({ traits: ["liver"] }, 80, 75, 2).total).toBe(3);
    expect(playerCapacity({ traits: ["liver"] }, 80, 75, 3).total).toBe(2);
  });
  it("applies a drink and strenuous activity to the next block", () => {
    useGame.setState({ energy: 38 });
    expect(
      useGame.getState().queue(action("drinks", { kind: "social", drinks: true, energy: -10 })),
    ).toBe(true);
    useGame.getState().advance();
    const g = useGame.getState();
    expect(g.alcohol).toBe(2);
    expect(playerCapacity(g.character, g.energy, g.composure, g.alcohol).total).toBe(2);
    g.advance();
    expect(useGame.getState().alcohol).toBe(1);
  });
  it("charges colleague coffee and lunch one DP, dinner zero official DP", () => {
    const social = action("meal", { kind: "social", worker: "pavel" });
    expect(participantTime(social, "pavel", 0)).toBe(1);
    expect(participantTime(social, "pavel", 1)).toBe(1);
    expect(participantTime(social, "pavel", 3)).toBe(0);
  });
  it("reserves four daily baseline DP for each colleague", () => {
    expect([0, 1, 2].reduce((n, b) => n + baselineTime("pavel", b), 0)).toBe(4);
    expect(baselineTime("pavel", 3)).toBe(0);
  });
  it("requires explicit displacement and penalises neglected baseline duties", () => {
    const work = action("task", { worker: "pavel", timeCost: 0 });
    expect(useGame.getState().queue(work)).toBe(false);
    expect(useGame.getState().queue({ ...work, overload: true })).toBe(true);
    useGame.getState().advance();
    expect(useGame.getState().colleagues["pavel"]?.fatigue).toBe(28);
    expect(useGame.getState().meters.confidence).toBe(54);
  });
  it("routine conversations consume neither player DP nor colleague capacity", () => {
    const first = action("routine-one", { kind: "dialogue", worker: "pavel", timeCost: 0 });
    const second = action("routine-two", { kind: "dialogue", worker: "pavel", timeCost: 0 });
    expect(participantTime(first, "pavel", 0)).toBe(0);
    expect(validatePlan([first, second], 0, initialEconomy())).toBeNull();
  });
  it("allows a later explicitly authorised conversation to displace routine work", () => {
    const first = action("first", { kind: "dialogue", worker: "pavel" });
    const second = action("second", {
      kind: "dialogue",
      worker: "pavel",
      timeCost: 0,
      helper: "pavel",
      overload: true,
    });
    expect(validatePlan([first, second], 0, initialEconomy())).toBeNull();
    expect(validatePlan([first, { ...second, overload: false }], 0, initialEconomy())).toContain(
      "has routine duties this block",
    );
  });
  it("caps each colleague at 2 DP even with displacement", () => {
    expect(
      validatePlan(
        [
          action("a", { worker: "pavel", timeCost: 0, overload: true }),
          action("b", { kind: "dialogue", worker: "pavel", overload: true }),
        ],
        0,
        initialEconomy(),
      ),
    ).toContain("Pavel has no time left");
  });
  it("keeps an already completed journey when a replacement activity is proposed", () => {
    expect(useGame.getState().move("ministry")).toBe(true);
    const travel = useGame.getState().pending[0]!;
    expect(useGame.getState().queue(action("too-long", { timeCost: 4 }), true)).toBe(false);
    expect(useGame.getState().pending).toEqual([travel]);
    expect(useGame.getState().queue(action("fits", { timeCost: 3 }), true)).toBe(true);
    expect(useGame.getState().pending.map((p) => p.id)).toEqual([travel.id, "fits"]);
  });
  it("retains the old plan when an atomic replacement is unaffordable", () => {
    useGame.getState().queue(action("original"));
    expect(
      useGame.getState().queue(action("replacement", { cashCost: 3401, timeCost: 2 }), true),
    ).toBe(false);
    expect(useGame.getState().pending.map((p) => p.id)).toEqual(["original"]);
  });
  it("charges reserved spending once on resolution and frees it on removal", () => {
    useGame.getState().queue(action("bill", { cashCost: 280 }));
    expect(availableFunds(useGame.getState().economy, useGame.getState().pending)).toBe(2320);
    useGame.getState().removeDecision("bill");
    expect(availableFunds(useGame.getState().economy, [])).toBe(2600);
    useGame.getState().queue(action("bill", { cashCost: 280 }));
    useGame.getState().advance();
    expect(useGame.getState().economy.funds).toBe(9720);
  });
  it("grants the one-off ƒ1,500 supplement two blocks after paperwork, at HQ cost 5", () => {
    useGame.getState().requestSupplement();
    useGame.getState().advance();
    expect(useGame.getState().meters.confidence).toBe(50);
    expect(useGame.getState().economy.funds).toBe(10000);
    useGame.getState().advance();
    expect(useGame.getState().economy.funds).toBe(10000);
    useGame.getState().advance();
    expect(useGame.getState().economy.funds).toBe(11500);
    useGame.getState().requestSupplement();
    expect(useGame.getState().pending).toEqual([]);
  });
  it("releases ƒ500 only from reserves, with actual HQ goodwill penalty", () => {
    useGame.getState().raidReserve();
    expect(useGame.getState().economy.ringFence).toBe(5000);
    expect(useGame.getState().economy.funds).toBe(10000);
    expect(useGame.getState().goodwillHistory.at(-1)?.after.confidence).toBe(50);
  });
  it("reserves both golf blocks and pays only once", () => {
    useGame
      .getState()
      .queue(action("golf", { timeCost: 2, remainingBlocks: 2, cashCost: 400, score: 3 }));
    useGame.getState().advance();
    expect(useGame.getState().score).toBe(0);
    expect(useGame.getState().queue(action("extra"))).toBe(true);
    useGame.getState().removeDecision("golf");
    expect(useGame.getState().pending).toHaveLength(2);
    useGame.getState().advance();
    expect(useGame.getState().score).toBe(3);
    expect(useGame.getState().economy.funds).toBe(9600);
  });
  it("revalidates yesterday atomically against today's funds", () => {
    useGame.setState({ yesterday: { 0: [action("expensive", { cashCost: 3401 })] } });
    useGame.getState().queue(action("kept"));
    useGame.getState().repeatYesterday();
    expect(useGame.getState().pending[0]?.id).toBe("kept");
  });
  it("migrates legacy savings into currency while retaining a legal pending plan", async () => {
    const migrate = useGame.persist.getOptions().migrate;
    if (!migrate) throw new Error("Save migration missing");
    const migrated = await migrate(
      { day: 3, block: 1, meters: { budget: 60 }, pending: [action("rest")] },
      2,
    );
    expect(migrated.economy.funds).toBe(10000);
    expect(migrated.block).toBe(1);
    expect(migrated.pending[0]?.id).toBe("rest");
  });
});
