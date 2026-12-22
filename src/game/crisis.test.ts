import { beforeEach, describe, expect, it } from "vitest";
import { agendaItems, describeCommitment } from "./agenda";
import {
  applyChapterResult,
  chapterResultFrom,
  exportCareer,
  importCareer,
  newCareer,
} from "./career";
import { activeChapter } from "./chapters";
import {
  activeCrisis,
  ceilings,
  choiceDp,
  crisisById,
  lossList,
  rescueCost,
  scarredBy,
} from "./crisis";
import { buildDebrief } from "./debrief";
import { money } from "./economy";
import { clippings } from "./press";
import { nextStep, stepsOf } from "./mission";
import { nextActions } from "./next-actions";
import { applyEffects, type PendingDecision, type StoryEvent } from "./rules";
import { checkQueue, useGame, type SavedGame } from "./store";

const chapter = activeChapter();
const character = { title: "Mx", name: "Test", portrait: "diplomat-1", bio: "", traits: [] };
const power = () => crisisById("power-cut")!;
const state = () => useGame.getState();
/** Start of the block, with nothing else going on: no events, and all mail already answered. */
const at = (day: number, block: number, extra: Record<string, unknown> = {}) =>
  useGame.setState({
    day,
    block,
    minute: chapter.manifest.blocks[block]!.time,
    events: [],
    pending: [],
    handled: Object.fromEntries(chapter.emails.map((e) => [e.id, "reply"])),
    completedEvents: chapter.invitations.map((i) => i.id),
    storyOutcomes: Object.fromEntries(
      chapter.invitations.map((i) => [i.id, { status: "missed" as const }]),
    ),
    demarches: Object.fromEntries(
      chapter.demarches.instructions.map((d) => [d.id, { status: "skipped" as const }]),
    ),
    ...extra,
  });
const answer = (
  id: string,
  saved: string[],
  favour?: string,
  extra: object = {},
): PendingDecision => ({
  id: `crisis-${id}`,
  kind: "event",
  source: "",
  text: "",
  effects: {},
  crisis: { id, saved, ...(favour ? { favour } : {}) },
  ...extra,
});
const meters = { confidence: 60, goodwill: 60, morale: 60, sanity: 60 };

beforeEach(() => {
  state().start(character);
  at(5, 1, { meters: { ...meters } });
});

describe("crisis rules", () => {
  it("charges one DP more per abandoned staff stake, at most four", () => {
    const lost = (c: string, s: string) => `crisis:${c}:lost:${s}`;
    expect(rescueCost(power(), [])).toBe(2);
    expect(rescueCost(crisisById("early-inspector")!, [lost("power-cut", "kitchen")])).toBe(3);
    // Only earlier crises count.
    expect(rescueCost(power(), [lost("margin-notes", "lucien")])).toBe(2);
    expect(
      rescueCost(crisisById("day-before")!, [
        lost("power-cut", "kitchen"),
        lost("early-inspector", "overtime"),
        lost("margin-notes", "lucien"),
      ]),
    ).toBe(4);
    expect(choiceDp(power(), { saved: ["kitchen", "consular-queue"], favour: "kitchen" }, [])).toBe(
      2,
    );
  });

  it("derives the ceilings from the stakes let go", () => {
    const flags = ["crisis:power-cut:lost:secure-fax", "crisis:power-cut:saved:kitchen"];
    expect(ceilings(flags)).toEqual({ confidence: 88, goodwill: 100, morale: 100, sanity: 100 });
    expect(scarredBy("confidence", flags)).toEqual(["One socket at a time"]);
    expect(
      applyEffects({ ...meters, confidence: 87 }, { confidence: 10 }, ceilings(flags)),
    ).toEqual({ ...meters, confidence: 88 });
  });

  it("says in plain words what letting a stake go costs", () => {
    const list = lossList(power().stakes[2]!, {
      ceilings: ceilings([]),
      name: () => "Ketu",
      money,
      surcharge: true,
    });
    expect(list).toEqual([
      "Morale −10",
      "Ketu trusts you less (−12)",
      "Ketu trusts you less (−4)",
      "ƒ400",
      "Every later rescue costs 1 DP more",
    ]);
  });
});

describe("answering a crisis", () => {
  it("costs what the store says and applies what was saved and lost", () => {
    const trust = state().colleagues["ines"]!.trust;
    expect(
      state().queue(answer("power-cut", ["kitchen", "secure-fax"], undefined, { timeCost: 0 })),
    ).toBe(true);
    expect(state().pending[0]).toMatchObject({ timeCost: 4, source: "One socket at a time" });
    state().advance();
    const s = state();
    expect(s.storyFlags).toEqual(
      expect.arrayContaining([
        "crisis:power-cut:saved:kitchen",
        "crisis:power-cut:saved:secure-fax",
        "crisis:power-cut:lost:consular-queue",
      ]),
    );
    expect(s.storyFlagDays["crisis:power-cut:lost:consular-queue"]).toBe(5);
    expect(s.meters).toMatchObject({ confidence: 62, goodwill: 51, morale: 63 });
    expect(s.colleagues["ines"]!.trust).toBe(trust - 6);
    expect(ceilings(s.storyFlags).goodwill).toBe(86);
    const entry = s.goodwillHistory.find((h) => h.source === "Light the consular hall")!;
    expect([entry.before.goodwill, entry.after.goodwill]).toEqual([60, 51]);
    expect(s.report.map((r) => r.text).join("\n")).toContain(
      "Light the consular hall (let go). The hall is cleared by torchlight.",
    );
    expect(s.report.map((r) => r.text).join("\n")).toContain("Save Ketu’s cold store (saved).");
  });

  it("loses all three when nobody answers, with deniability on the penalties only", () => {
    state().start({ ...character, traits: ["replyall"] });
    at(5, 1, { meters: { ...meters } });
    state().advance();
    const s = state();
    expect(s.storyFlags.filter((f) => f.startsWith("crisis:power-cut:lost:"))).toHaveLength(3);
    expect(s.meters.confidence).toBeLessThan(60 - 9);
    // The scar is not scaled.
    expect(ceilings(s.storyFlags)).toMatchObject({ confidence: 88, goodwill: 86 });
    expect(s.goodwillHistory.at(-1)!.kind).toBe("Missed instruction");
    expect(s.report.some((r) => r.text.includes("All three are lost"))).toBe(true);
  });

  it("refuses what is not allowed", () => {
    const error = (decision: PendingDecision) => checkQueue(state(), decision).error;
    expect(error(answer("power-cut", ["kitchen", "secure-fax", "consular-queue"]))).toBe(
      "You cannot save everything.",
    );
    expect(error(answer("power-cut", ["cat"]))).toBe("That is not at stake here.");
    expect(error(answer("power-cut", ["kitchen", "kitchen"]))).toBeTruthy();
    expect(error(answer("power-cut", []))).toBe("Choose something to save.");
    expect(error(answer("power-cut", ["consular-queue"], "consular-queue"))).toBe(
      "Nobody owes you that favour.",
    );
    expect(error(answer("day-before", ["suite"]))).toBe("That matter is no longer open.");
    useGame.setState({
      pending: [{ id: "busy", kind: "work", source: "", text: "", effects: {}, timeCost: 3 }],
    });
    expect(error(answer("power-cut", ["kitchen"]))).toBe("That needs 2 DP and you have 1 left.");
  });

  it("spends a favour for a free rescue", () => {
    useGame.setState({ favours: { owedToYou: { "port-officer": 1 }, youOwe: {} } });
    expect(
      state().queue(answer("power-cut", ["consular-queue", "kitchen"], "consular-queue")),
    ).toBe(true);
    expect(state().pending[0]!.timeCost).toBe(2);
    state().advance();
    expect(state().favours.owedToYou["port-officer"]).toBe(0);
    expect(state().storyFlags).toContain("crisis:power-cut:saved:consular-queue");
  });

  it("can be replaced or removed, and is not swept away by a replaced plan", () => {
    state().queue(answer("power-cut", ["kitchen"]));
    state().queue(answer("power-cut", ["secure-fax"]));
    expect(state().pending).toHaveLength(1);
    expect(state().pending[0]!.crisis!.saved).toEqual(["secure-fax"]);
    state().queue(
      { id: "player-work", kind: "work", source: "", text: "", effects: {}, timeCost: 1 },
      true,
    );
    expect(state().pending.map((p) => p.id)).toEqual(["crisis-power-cut", "player-work"]);
    state().removeDecision("crisis-power-cut");
    expect(state().pending.map((p) => p.id)).toEqual(["player-work"]);
  });

  it("takes only free money", () => {
    const e = state().economy;
    const funds = e.ringFence + (e.missionReserve ?? 0) + 100;
    useGame.setState({ economy: { ...e, funds } });
    state().advance();
    expect(state().economy.funds).toBe(funds - 100);
    expect(
      state()
        .report.map((r) => r.text)
        .join("\n"),
    ).toContain("ƒ100");
  });

  it("makes later rescues dearer after the staff are let go", () => {
    at(7, 2, { storyFlags: ["crisis:power-cut:lost:kitchen"] });
    expect(state().queue(answer("early-inspector", ["petty-cash"]))).toBe(true);
    expect(state().pending[0]!.timeCost).toBe(3);
  });

  it("holds every later gain under the scar", () => {
    at(5, 0, {
      meters: { ...meters, confidence: 87 },
      storyFlags: ["crisis:power-cut:lost:secure-fax"],
      pending: [
        {
          id: "gain",
          kind: "work",
          source: "Gain",
          text: "Gain.",
          effects: { confidence: 10 },
          timeCost: 1,
        },
      ],
    });
    state().advance();
    expect(state().meters.confidence).toBe(88);
    expect(state().goodwillHistory.at(-1)!.after.confidence).toBe(88);
  });

  it("holds the press clipping under the scar too", () => {
    const id = clippings().find((c) => c.signal || c.capital)!.id;
    at(6, 0, {
      meters: { ...meters, confidence: 88 },
      storyFlags: ["crisis:power-cut:lost:secure-fax"],
      pressDay: 6,
      pressIds: [id],
    });
    state().clipPress(id);
    expect(state().meters.confidence).toBe(88);
  });

  describe("reopening a step", () => {
    const done = () => stepsOf("clearance").map((s) => s.id);
    const lose = (extra: Record<string, unknown>) => {
      at(10, 1, {
        visit: { clearance: true },
        missionSteps: { ...state().missionSteps, clearance: done() },
        ...extra,
      });
      state().queue(answer("margin-notes", ["ministers-office", "lucien"]));
      state().advance();
      return state();
    };

    it("sends a finished landing form back", () => {
      const reserve = state().economy.missionReserve!;
      const s = lose({ setbacksApplied: ["arrival-moves", "form-superseded"] });
      expect(nextStep(s.missionSteps, "clearance")!.id).toBe("landing-form");
      expect(s.visit["clearance"]).toBe(false);
      expect(s.economy.missionReserve).toBeLessThanOrEqual(reserve);
      expect(s.report.map((r) => r.text).join("\n")).toContain("Landing form must be done again");
    });

    it("cancels one still in delivery and spends an unofficial way", () => {
      const s = lose({
        visit: {},
        missionSteps: { ...state().missionSteps, clearance: ["note-verbale"] },
        routeDeliveries: { "clearance.landing-form": { route: "x", dueDay: 12 } },
      });
      expect(s.routeDeliveries["clearance.landing-form"]).toBeUndefined();
    });

    it("does nothing to a step not yet done", () => {
      const s = lose({
        visit: {},
        missionSteps: { ...state().missionSteps, clearance: ["note-verbale"] },
      });
      expect(s.missionSteps["clearance"]).toEqual(["note-verbale"]);
      expect(s.report.map((r) => r.text).join("\n")).not.toContain("must be done again");
    });
  });

  it("leaves a save that is past the day alone", () => {
    at(6, 1);
    expect(activeCrisis(state())).toBeUndefined();
    state().advance();
    expect(state().storyFlags.some((f) => f.startsWith("crisis:"))).toBe(false);
  });

  it("survives export and import with the answer still waiting", () => {
    state().queue(answer("power-cut", ["kitchen"]));
    const posting = Object.fromEntries(
      Object.entries(state()).filter(([, v]) => typeof v !== "function"),
    ) as SavedGame;
    const career = applyChapterResult(
      newCareer(character, null, "2006-01-01T00:00:00Z"),
      chapterResultFrom(posting, "2006-01-02T00:00:00Z"),
    );
    const back = importCareer(exportCareer({ career, posting }));
    expect(back.ok && back.slot.posting!.pending[0]!.crisis).toEqual({
      id: "power-cut",
      saved: ["kitchen"],
    });
  });

  it("takes the story event's block and lets it come back later", () => {
    const event = chapter.campaign.events.find((e) => !e.location && !e.relationshipGate)!;
    const events = [event, event] as StoryEvent[];
    at(5, 1, { events });
    expect(
      checkQueue(state(), {
        id: `event-${event.id}`,
        kind: "event",
        source: "",
        text: "",
        effects: {},
        eventId: event.id,
        eventChoice: event.choices[0]!.id,
      }).error,
    ).toBeTruthy();
    state().advance();
    expect(state().completedEvents).not.toContain(event.id);
    expect(state().storyOutcomes[event.id]).toBeUndefined();
  });

  it("is announced the morning before", () => {
    at(3, 3);
    state().advance();
    expect(state().day).toBe(4);
    expect(state().report.map((r) => r.text)).toContain(power().omen);
  });
});

describe("crisis elsewhere in the game", () => {
  it("is the first thing to do, and in the diary as all lost", () => {
    const actions = nextActions(state(), chapter);
    expect(actions[0]).toMatchObject({ id: "crisis-power-cut", target: { kind: "event" } });
    expect(agendaItems(state(), chapter).find((i) => i.id === "crisis-power-cut")).toMatchObject({
      urgent: true,
      where: "Telephone · all three will be lost",
    });
    state().queue(answer("power-cut", ["kitchen"]));
    expect(nextActions(state(), chapter).some((a) => a.id === "crisis-power-cut")).toBe(false);
    expect(agendaItems(state(), chapter).some((i) => i.id === "crisis-power-cut")).toBe(false);
    expect(describeCommitment(state().pending[0]!, chapter)).toMatchObject({
      what: "One socket at a time",
      choice: "Saving: Save Ketu’s cold store",
      dp: 2,
    });
  });

  it("is listed in the debrief", () => {
    useGame.setState({
      ending: "promoted",
      storyFlags: ["crisis:power-cut:lost:secure-fax", "crisis:power-cut:saved:kitchen"],
    });
    const sections = buildDebrief(state()).sections;
    expect(sections.find((s) => s.heading === "What you let go")!.lines).toEqual([
      "Keep the secure fax running · One socket at a time",
    ]);
    expect(sections.find((s) => s.heading === "What you saved")!.lines).toEqual([
      "Save Ketu’s cold store · One socket at a time",
    ]);
  });
});
