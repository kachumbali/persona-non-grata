import { beforeEach, describe, expect, it } from "vitest";
import { activeChapter } from "./chapters";
import { emptyProgress } from "./mission";
import { dpLeft, missionPace, nextActions } from "./next-actions";
import { recapOf } from "./recap";
import { useGame } from "./store";

const chapter = activeChapter();
const character = { title: "Mx", name: "Test", portrait: "diplomat-1", bio: "", traits: [] };
const at = (day: number, block: number, extra = {}) =>
  useGame.setState({
    day,
    block,
    minute: chapter.manifest.blocks[block]!.time,
    events: [],
    ...extra,
  });
const allRead = () => Object.fromEntries(chapter.emails.map((e) => [e.id, "reply"]));
const ids = () => nextActions(useGame.getState(), chapter).map((a) => a.id);
const busy = (dp: number) =>
  ({ id: "busy", kind: "work", source: "Busy", text: "", effects: {}, timeCost: dp }) as const;

beforeEach(() => {
  useGame.getState().start(character);
  at(1, 0);
});

describe("next actions", () => {
  it("on the first morning: the post, then the mission, then a colleague", () => {
    const list = ids();
    expect(list[0]).toBe("mail-new-fax");
    const step = list.indexOf("step-clearance-note-verbale");
    expect(step).toBeGreaterThan(list.indexOf("mail-new-fax"));
    expect(list.findIndex((id) => id.startsWith("talk-"))).toBeGreaterThan(step);
    expect(list).not.toContain("end-block");
  });

  it("puts an unanswered pop-up first, then what the block would punish", () => {
    const event = chapter.campaign.events.find((e) => !e.location)!;
    at(1, 1, { events: [event, event] });
    const list = ids();
    expect(list[0]).toBe(`event-${event.id}`);
    expect(list[1]).toMatch(/^mail-due-/);
  });

  it("with all mail read, starts on the mission", () => {
    at(1, 0, { handled: allRead() });
    const [first] = nextActions(useGame.getState(), chapter);
    expect(first!.target).toMatchObject({ kind: "tasks", worker: "self" });
    expect(first!.why).toContain("needs three more steps before Day 15");
  });

  it("away from the embassy, sends you back only for a fax that will be ignored", () => {
    at(1, 0, { location: "ministry" });
    expect(ids().filter((id) => id.endsWith("-fax"))).toEqual([]);
    at(1, 1, { location: "ministry" });
    const action = nextActions(useGame.getState(), chapter).find((a) => a.id === "mail-due-fax")!;
    expect(action.target).toEqual({ kind: "travel", location: "embassy" });
    expect(action.title).toContain("Return to the embassy");
  });

  it("with no DP left, says so and offers only what costs none", () => {
    at(1, 1, { pending: [busy(4)] });
    expect(dpLeft(useGame.getState())).toBe(0);
    const list = nextActions(useGame.getState(), chapter);
    expect(list.filter((a) => a.id.startsWith("mail-"))).toEqual([]);
    expect(list[0]!.target).toEqual({ kind: "end-block" });
    expect(list[0]!.title).toBe("End the midday");
    // Never contradicting the confirmation: the post is still unanswered.
    expect(list[0]!.why).toMatch(/will go unanswered/);
    // What follows costs none of your DP: a colleague's errand, or a free chat.
    for (const action of list.slice(1)) {
      expect(["tasks", "talk"]).toContain(action.target.kind);
      if (action.target.kind === "tasks") expect(action.target.worker).not.toBe("self");
    }
  });

  it("mid-chapter, lists open steps with the most overdue first and skips planned ones", () => {
    at(9, 0, {
      handled: allRead(),
      missionSteps: { ...emptyProgress(), programme: ["first-draft"] },
      demarches: Object.fromEntries(
        chapter.demarches.instructions.map((d) => [d.id, { status: "skipped" }]),
      ),
    });
    const steps = () => ids().filter((id) => id.startsWith("step-"));
    expect(steps()[0]).toBe("step-clearance-note-verbale");
    expect(steps().at(-1)).toBe("step-programme-amendments");
    useGame.setState({ pending: [{ ...busy(2), task: "clearance", step: "note-verbale" }] });
    expect(steps()).not.toContain("step-clearance-note-verbale");
  });

  it("on the final day offers no arrangements, only the end", () => {
    at(15, 0, {
      handled: allRead(),
      completedEvents: chapter.campaign.events.map((e) => e.id),
      storyOutcomes: Object.fromEntries(
        chapter.invitations.map((i) => [i.id, { status: "missed" }]),
      ),
      demarches: Object.fromEntries(
        chapter.demarches.instructions.map((d) => [d.id, { status: "skipped" }]),
      ),
    });
    const list = nextActions(useGame.getState(), chapter);
    expect(list.map((a) => a.id)).toEqual(["end-block"]);
    expect(list[0]!.why).toContain("arrives today");
  });

  it("offers company in a quiet evening before going home", () => {
    at(3, 3, { handled: allRead(), missionSteps: emptyProgress() });
    const list = nextActions(useGame.getState(), chapter);
    const dinner = list.findIndex((a) => a.target.kind === "invite");
    const end = list.findIndex((a) => a.id === "end-block");
    expect(list.some((a) => a.id.startsWith("talk-"))).toBe(true);
    expect(dinner).toBeGreaterThanOrEqual(0);
    if (end >= 0) expect(end).toBeGreaterThan(dinner);
  });

  it("offers dinner once, first to someone with a scene of their own", () => {
    at(3, 3, { handled: allRead() });
    const dinner = () =>
      nextActions(useGame.getState(), chapter).find((a) => a.target.kind === "invite");
    const first = dinner()!.target;
    if (first.kind !== "invite") throw new Error("not a dinner");
    expect(chapter.hospitality.map((s) => s.guest)).toContain(first.guest);
    useGame.setState({ pending: [{ ...busy(1), kind: "social" }] });
    expect(dinner()).toBeUndefined();
  });

  it("puts a guest who waits at a table first, and an open suggestion on the list", () => {
    const outing = {
      ...{ id: 1, guest: "sola", venue: "local", day: 3, block: 1 },
      ...{ by: "call" as const, state: "agreed" as const, reply: "Yes." },
    };
    at(3, 1, { handled: allRead(), outings: [outing] });
    const meal = nextActions(useGame.getState(), chapter).find((a) => a.target.kind === "meal");
    expect(meal?.title).toBe("Meet Sola for lunch at Auntie’s Courtyard");
    at(3, 1, { handled: allRead(), outings: [{ ...outing, block: 3, state: "offer" }] });
    expect(nextActions(useGame.getState(), chapter).map((a) => a.title)).toContain("Answer Sola");
  });

  it("suggests only people who are in and still have a topic", () => {
    at(3, 0, { location: "bar" });
    expect(ids().some((id) => id.startsWith("talk-"))).toBe(false);
    at(3, 1, { location: "bar" });
    const talk = ids().find((id) => id.startsWith("talk-"))!;
    const npc = talk.slice("talk-".length);
    useGame.setState({
      storyFlags: chapter.dialogues[npc]!.map((topic) => `dialogue:${npc}:${topic.id}`),
    });
    expect(ids()).not.toContain(talk);
  });

  it("says nothing once the posting has ended", () => {
    useGame.setState({ ending: "promoted" });
    expect(ids()).toEqual([]);
  });
});

describe("mission pace", () => {
  const pace = () => missionPace(useGame.getState(), chapter);
  it("raises no alarm on Day 1", () => {
    expect(pace()).toMatchObject({ done: 0, total: 13, late: 0, text: "on track" });
  });
  it("counts what could be done once something has waited since an earlier day", () => {
    at(2, 0);
    expect(pace().text).toBe("3 steps could be done today");
  });
  it("is on track when everything possible is done or in delivery", () => {
    at(2, 0, {
      missionSteps: { ...emptyProgress(), clearance: ["note-verbale"], programme: ["first-draft"] },
      routeDeliveries: { "lounge.reservation": { route: "official", dueDay: 3 } },
    });
    expect(pace()).toMatchObject({ done: 2, text: "on track" });
  });
});

describe("recap", () => {
  it("separates goodwill changes, with their causes, from the other lines", () => {
    const entry = { day: 1, time: 480, text: "Capital frowns." };
    const change = {
      ...entry,
      source: "Fax",
      kind: "Outcome",
      before: { confidence: 50, goodwill: 50 },
      after: { confidence: 47, goodwill: 50 },
    } as const;
    expect(recapOf([entry, { ...entry, text: "A quiet day." }], [change])).toEqual({
      changes: [change],
      lines: ["A quiet day."],
    });
  });
});
