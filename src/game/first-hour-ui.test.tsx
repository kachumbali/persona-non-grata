import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { BlackBerry } from "./components/BlackBerry";
import { GameScreen } from "./components/GameScreen";
import { PlaceScene } from "./components/PlaceScene";
import { activeChapter } from "./chapters";
import { firstDayChecklist } from "./first-hour";
import { useGame } from "./store";
import { currentTip } from "./tips";
import { useUi } from "./ui";

vi.mock("./components/CityMap", () => ({ CityMap: () => <div>City</div>, SPOTS: {} }));
vi.mock("./components/Interruption", () => ({ Interruption: () => <div>Interruption</div> }));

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
beforeEach(() => {
  useGame.getState().start(character);
  useUi.getState().clear();
  at(1, 0);
});
afterEach(cleanup);

describe("badges", () => {
  it("shows a quiet badge for Capital's Day 1 Morning faxes, which cost nothing yet", () => {
    render(<PlaceScene onLeave={() => {}} />);
    const badge = screen.getByRole("img", { name: "2 faxes waiting, no penalty yet" });
    expect(badge).toHaveAttribute("data-kind", "unread");
    expect(screen.queryByRole("img", { name: /answer/ })).toBeNull();
  });

  it("shows strong badges on the fax, the PC and the PC's Mail tab once mail costs something", () => {
    at(1, 1);
    render(<PlaceScene onLeave={() => {}} />);
    const fax = screen.getByRole("img", { name: "2 faxes waiting, answer them this block" });
    expect(fax).toHaveAttribute("data-kind", "urgent");
    const mailPc = screen.getAllByRole("img", { name: "1 mail waiting, answer it this block" });
    expect(mailPc).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Use your PC" }));
    expect(
      screen.getAllByRole("img", { name: "1 mail waiting, answer it this block", hidden: true }),
    ).toHaveLength(2);
    const tab = screen.getByRole("button", { name: /^Courrielleur 98/ });
    expect(within(tab).getByRole("img")).toHaveAttribute("data-kind", "urgent");
  });

  it("drops a badge when the mail is answered", () => {
    at(1, 1, { handled: { e1: "reply", e2: "reply" } });
    render(<PlaceScene onLeave={() => {}} />);
    expect(screen.queryByRole("img", { name: /faxes? waiting/ })).toBeNull();
  });

  it("badges the BlockBerry button and Mail tab away from the office, and says the fax needs the embassy", () => {
    at(1, 1, { location: "ministry" });
    render(<BlackBerry />);
    const phone = screen.getByRole("button", { name: /^BlockBerry phone/ });
    expect(within(phone).getByRole("img")).toHaveAttribute("data-kind", "urgent");
    expect(phone).toHaveAccessibleName(/3 mails waiting, answer them this block/);
    fireEvent.click(phone);
    expect(screen.getByText(/only be read at the embassy/)).toBeInTheDocument();
  });
});

describe("what is waiting, under the header", () => {
  const panel = () => screen.getByRole("region", { name: "What now?" });
  const more = () => fireEvent.click(screen.getByRole("button", { name: "More to do" }));

  it("lists what would be ignored and opens the fax", () => {
    at(1, 1);
    render(<GameScreen />);
    more();
    expect(panel()).toHaveTextContent("Read 2 faxes from Capital");
    expect(panel()).toHaveTextContent("Read 1 mail on the PC");
    expect(useUi.getState().request).toBeNull();
    fireEvent.click(within(panel()).getByRole("button", { name: /faxes from Capital/ }));
    expect(screen.getByText(/SECURE FAX/)).toBeInTheDocument();
    expect(useGame.getState().firstHour.opened).toContain("fax");
  });

  it("opens the fax window in the office scene from a request, and marks it read", () => {
    render(<PlaceScene onLeave={() => {}} />);
    act(() => useUi.getState().open("fax"));
    expect(screen.getByText(/SECURE FAX/)).toBeInTheDocument();
    expect(useGame.getState().firstHour.opened).toContain("fax");
    expect(useUi.getState().request).toBeNull();
  });

  it("says a fax is read at the embassy when the player is elsewhere", () => {
    at(1, 1, { location: "ministry" });
    render(<GameScreen />);
    more();
    expect(panel()).toHaveTextContent("The fax is read at the embassy");
    expect(within(panel()).getByRole("button", { name: /Return to the embassy: 2 faxes/ }));
    expect(within(panel()).getByRole("button", { name: /1 mail on the BlockBerry/ }));
  });

  it("drops the mail once answered, and never blocks an interruption", () => {
    at(1, 1, { handled: Object.fromEntries(chapter.emails.map((e) => [e.id, "reply"])) });
    render(<GameScreen />);
    const items = [...panel().querySelectorAll("[data-primary]")].map((b) => b.textContent);
    expect(items.join()).not.toMatch(/fax|mail on/);
    expect(screen.getByText("Interruption")).toBeInTheDocument();
  });
});

describe("the end-of-block confirmation", () => {
  it("lists unanswered faxes and PC mail grouped by device when two faxes are unanswered", () => {
    at(1, 1);
    render(<BlackBerry />);
    fireEvent.click(screen.getByRole("button", { name: /End /i }));
    const dialog = screen.getByRole("alertdialog");
    const list = within(dialog).getByLabelText("Mail that will be marked ignored");
    expect(list).toHaveTextContent("Secure fax: 2 faxes");
    expect(list).toHaveTextContent("PC mail: 1 mail");
    expect(useGame.getState().block).toBe(1);
    fireEvent.click(within(dialog).getByRole("button", { name: "End the block anyway" }));
    expect(useGame.getState().block).toBe(2);
  });

  it("does not trigger for mail in its grace period", () => {
    render(<BlackBerry />);
    fireEvent.click(screen.getByRole("button", { name: /End /i }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(useGame.getState().block).toBe(1);
  });
});

describe("the first-day checklist", () => {
  it("ticks itself off from real state", () => {
    const state = () => useGame.getState();
    const done = () =>
      firstDayChecklist(state(), chapter)
        .filter((i) => i.done)
        .map((i) => i.id);
    render(<GameScreen />);
    const list = screen.getByLabelText("First-day checklist");
    expect(within(list).queryAllByRole("listitem")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "More to do" }));
    fireEvent.click(within(list).getByRole("button", { name: /First day: 0 of 5 done/ }));
    expect(within(list).getAllByRole("listitem")).toHaveLength(5);
    expect(done()).toEqual([]);
    act(() => state().markFirstHour("fax"));
    expect(done()).toEqual(["fax"]);
    expect(within(list).getAllByRole("listitem")[0]).toHaveAttribute("data-done", "true");
    act(() => state().markFirstHour("pc"));
    act(() =>
      state().queue({
        id: "conversation-sola",
        kind: "dialogue",
        source: "Conversation with Sola",
        text: "",
        effects: {},
        timeCost: 1,
        worker: "sola",
      }),
    );
    expect(done()).toEqual(["fax", "pc", "colleague"]);
    act(() => state().advance());
    expect(done()).toContain("end-block");
  });

  it("says one line when finished, and goes away with the next block", () => {
    render(<GameScreen />);
    fireEvent.click(screen.getByRole("button", { name: "More to do" }));
    act(() => {
      useGame.setState({
        firstHour: { opened: ["fax", "pc"], dismissed: false },
        missionSteps: { ...useGame.getState().missionSteps, clearance: ["note-verbale"] },
        todayPlans: { 0: [{ id: "c", kind: "dialogue", source: "", text: "", effects: {} }] },
      });
      at(1, 1);
    });
    expect(screen.getByRole("status")).toHaveTextContent("Five of five");
    act(() => at(1, 2));
    expect(screen.queryByLabelText("First-day checklist")).toBeNull();
    expect(useGame.getState().character?.firstHourDone).toBe(true);
  });

  it("is dismissed for good, and never returns in that career", () => {
    render(<GameScreen />);
    fireEvent.click(screen.getByRole("button", { name: "More to do" }));
    fireEvent.click(
      within(screen.getByLabelText("First-day checklist")).getByRole("button", { name: "Dismiss" }),
    );
    expect(screen.queryByLabelText("First-day checklist")).toBeNull();
    expect(useGame.getState().character?.firstHourDone).toBe(true);
    const career = useGame.getState().character!;
    useGame.getState().start(career);
    expect(useGame.getState().firstHour.dismissed).toBe(true);
  });

  it("appears only on Day 1", () => {
    at(2, 0);
    render(<GameScreen />);
    expect(screen.queryByLabelText("First-day checklist")).toBeNull();
  });
});

describe("first-day tips", () => {
  const tip = (view: "city" | "place") => currentTip(useGame.getState(), view, chapter)?.id;

  it("starts on the town with one sentence and no briefing in the way", () => {
    render(<GameScreen />);
    expect(screen.queryByRole("dialog")).toBeNull();
    const aside = screen.getByRole("complementary", { name: /^A word from (Clara|Theo) Winkel$/ });
    expect(aside).toHaveTextContent("A trip costs one Diplo-Point");
    fireEvent.click(within(aside).getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(useGame.getState().firstHour.opened).toEqual(["tip:town"]);
  });

  it("follows what the player does, one at a time", () => {
    expect(tip("place")).toBe("office");
    act(() => useGame.getState().markFirstHour("tip:office"));
    expect(tip("place")).toBeUndefined();
    act(() => at(1, 0, { location: "ministry" }));
    expect(tip("place")).toBe("away");
    act(() => at(1, 1, { location: "embassy" }));
    expect(tip("city")).toBe("meters");
    act(() => at(1, 2));
    expect(tip("city")).toBe("visit");
  });

  it("leaves people alone after Day 1, and those who dismissed the first-day list", () => {
    act(() => at(2, 0));
    expect(tip("city")).toBeUndefined();
    act(() => at(1, 0));
    act(() => useGame.getState().dismissChecklist());
    expect(tip("city")).toBeUndefined();
  });

  it("keeps every tip to one breath", () => {
    for (const { text } of chapter.postingBriefing.tips)
      expect(text.split(/\s+/).length).toBeLessThanOrEqual(20);
  });
});

describe("dismissed things stay dismissed", () => {
  it("does not show the press review again after a remount", () => {
    at(2, 0);
    const first = render(<GameScreen />);
    expect(screen.getByLabelText("Press review")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    first.unmount();
    render(<GameScreen />);
    expect(screen.queryByLabelText("Press review")).toBeNull();
  });

  it("migrates old saves with the checklist already dismissed", async () => {
    const options = useGame.persist.getOptions();
    const migrated = (await options.migrate!({ day: 2 }, 16)) as {
      firstHour: { dismissed: boolean };
    };
    expect(migrated.firstHour.dismissed).toBe(true);
  });
});
