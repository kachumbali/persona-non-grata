import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { activeChapter } from "./chapters";
import { DayPlanner } from "./components/DayPlanner";
import { VisitPlan } from "./components/VisitPlan";
import { emptyProgress, nextStep } from "./mission";
import { missionTasks } from "./rules";
import { useGame } from "./store";
import { useUi } from "./ui";

const chapter = activeChapter();
const click = (name: RegExp | string) => fireEvent.click(screen.getByRole("button", { name }));
beforeEach(() => {
  useGame
    .getState()
    .start({ title: "Mx", name: "Test", portrait: "diplomat-1", bio: "", traits: [] });
  useGame.setState({ events: [] });
  useUi.setState({ follow: null, taskFocus: null, table: null });
});
afterEach(cleanup);

describe("the calendar", () => {
  it("shows the four parts of today, and marks the present one", () => {
    render(<DayPlanner />);
    const day = screen.getByRole("region", { name: "Day 1 of 15" });
    expect(within(day).getAllByRole("group")).toHaveLength(4);
    expect(within(day).getByRole("group", { name: "Morning, 8:00, now" })).toBeInTheDocument();
  });
  it("puts a break of one's own in the calendar, and takes it out again", () => {
    render(<DayPlanner />);
    click("New");
    click(/^Take a break/);
    expect(useGame.getState().pending[0]?.id).toBe("rest");
    expect(screen.getByRole("button", { name: /^Personal time/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    click("Take it out");
    expect(useGame.getState().pending).toHaveLength(0);
  });
  it("lets the player eat alone only where the way is possible", () => {
    useGame.setState({ location: "ministry", block: 1 });
    render(<DayPlanner />);
    click("New");
    expect(screen.queryByRole("button", { name: /Eat alone.*kitchen/i })).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: /^Eat alone/ })[0]!);
    expect(useGame.getState().pending[0]).toMatchObject({ kind: "social", timeCost: 2 });
  });
  it("sends the player to the contacts to invite somebody", () => {
    render(<DayPlanner />);
    click("New");
    click(/^Invite somebody/);
    expect(useUi.getState().follow).toEqual({ kind: "invite" });
  });
  it("shows all fifteen days and opens the one that is tapped", () => {
    const invitation = chapter.invitations[0]!;
    useGame.setState({ day: invitation.announceDay });
    render(<DayPlanner />);
    click("15 days");
    const days = screen.getByRole("region", { name: "All 15 days" });
    expect(within(days).getAllByRole("button")).toHaveLength(15);
    fireEvent.click(
      within(days).getByRole("button", { name: new RegExp(`^Day ${invitation.day},`) }),
    );
    expect(screen.getByRole("region", { name: `Day ${invitation.day} of 15` })).toHaveTextContent(
      invitation.title,
    );
  });
  it("answers an invitation with a face instead of a list", () => {
    const invitation = chapter.invitations.find((i) => i.block !== 3)!;
    useGame.setState({ day: invitation.day, block: invitation.block });
    render(<DayPlanner />);
    click(new RegExp(`^${invitation.title}`));
    click(/^Sola/);
    const tick = screen.queryByRole("checkbox");
    if (tick) fireEvent.click(tick);
    click(new RegExp(invitation.choices.delegate.label.slice(0, 12)));
    expect(useGame.getState().pending[0]).toMatchObject({
      eventId: invitation.id,
      eventChoice: "delegate",
      worker: "sola",
    });
  });
});

describe("in a browser whose scrolling answers with a promise", () => {
  it("opens and closes the details without breaking", () => {
    const { scrollIntoView } = Element.prototype;
    Element.prototype.scrollIntoView = (() => Promise.resolve()) as typeof scrollIntoView;
    try {
      const { unmount } = render(<DayPlanner />);
      click("New");
      click("Close");
      expect(screen.getByRole("region", { name: "Day 1 of 15" })).toBeInTheDocument();
      unmount();
    } finally {
      Element.prototype.scrollIntoView = scrollIntoView;
    }
  });
});

describe("the visit plan", () => {
  const plain = () =>
    Object.keys(missionTasks()).find((t) => {
      const step = nextStep(useGame.getState().missionSteps, t);
      return step && !step.routes && step.earliestDay <= 3;
    })!;
  it("has no list to scroll through: tasks and people are buttons", () => {
    useGame.setState({ day: 3, missionSteps: emptyProgress() });
    const { container } = render(<VisitPlan />);
    expect(container.querySelectorAll("select")).toHaveLength(0);
    const task = plain();
    fireEvent.click(
      within(screen.getByRole("group", { name: "What?" })).getByRole("button", {
        name: new RegExp(`^${missionTasks()[task]}`),
      }),
    );
    const who = screen.getByRole("group", { name: "Who?" });
    expect(within(who).getByRole("button", { name: /^You/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    click(/^Do it yourself/);
    expect(useGame.getState().pending[0]).toMatchObject({ task, playerSlot: true });
  });
  it("opens with the task and the person from What now?", () => {
    useGame.setState({ day: 3, missionSteps: emptyProgress() });
    const task = plain();
    render(<VisitPlan />);
    act(() => useUi.getState().openTask({ task, worker: "self" }));
    expect(
      within(screen.getByRole("group", { name: "What?" })).getByRole("button", {
        name: new RegExp(`^${missionTasks()[task]}`),
      }),
    ).toHaveAttribute("aria-pressed", "true");
  });
  it("offers only the business of the place when the player is out", () => {
    useGame.setState({ location: "ministry" });
    render(<VisitPlan />);
    expect(screen.queryByRole("group", { name: "Who?" })).toBeNull();
    click(/^Keep the appointment/);
    expect(useGame.getState().pending[0]?.location).toBe("ministry");
  });
});
