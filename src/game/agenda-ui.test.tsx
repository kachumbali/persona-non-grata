import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { BlackBerry } from "./components/BlackBerry";
import { DayPlanner } from "./components/DayPlanner";
import { activeChapter } from "./chapters";
import { useGame } from "./store";

const invitation = activeChapter().invitations[0]!;
beforeEach(() => {
  useGame
    .getState()
    .start({ title: "Mx", name: "Test", portrait: "diplomat-1", bio: "", traits: [] });
  useGame.setState({
    day: invitation.day,
    block: invitation.block,
    minute: activeChapter().manifest.blocks[invitation.block]!.time,
    events: [],
    pending: [],
    storyOutcomes: {},
    todayPlans: {
      0: [
        { id: "rest", kind: "work", source: "Personal time", text: "", effects: {}, timeCost: 1 },
      ],
    },
  });
});
afterEach(cleanup);

describe("agenda", () => {
  it("shows past, current and later blocks, and an answered invitation once", () => {
    render(<DayPlanner />);
    expect(screen.getByRole("group", { name: /^Morning/ })).toHaveTextContent("Personal time");
    expect(screen.getByRole("group", { name: /, now$/ })).toHaveTextContent(invitation.title);
    expect(screen.getByRole("group", { name: /^Evening/ })).toBeInTheDocument();
    act(() =>
      useGame.setState({
        pending: [
          {
            id: "reply",
            kind: "event",
            source: invitation.title,
            text: "",
            effects: {},
            eventId: invitation.id,
            eventChoice: "decline",
          },
        ],
      }),
    );
    const entry = screen.getByRole("button", { name: new RegExp(`^${invitation.title}`) });
    fireEvent.click(entry);
    expect(screen.getByRole("region", { name: invitation.title })).toHaveTextContent(
      invitation.choices.decline.label,
    );
    fireEvent.click(screen.getByRole("button", { name: "Take it out" }));
    expect(useGame.getState().pending).toHaveLength(0);
  });
  it("shows the chosen commitment in phone status", () => {
    useGame.setState({
      pending: [
        {
          id: "reply",
          kind: "event",
          source: invitation.title,
          text: "",
          effects: {},
          eventId: invitation.id,
          eventChoice: "decline",
        },
      ],
    });
    render(<BlackBerry />);
    fireEvent.click(screen.getByRole("button", { name: /BlockBerry phone/ }));
    expect(screen.getByText(invitation.choices.decline.label, { exact: false })).toHaveTextContent(
      invitation.title,
    );
    expect(screen.getByText(invitation.choices.decline.label, { exact: false })).toHaveTextContent(
      "You",
    );
  });
  it("ends without confirmation when no timed item is unanswered", () => {
    useGame.setState({
      storyOutcomes: Object.fromEntries(
        activeChapter().invitations.map((i) => [i.id, { status: "chosen" as const }]),
      ),
      demarches: Object.fromEntries(
        activeChapter().demarches.instructions.map((d) => [d.id, { status: "delivered" as const }]),
      ),
      // Mail still waiting would also trigger the confirmation (see first-hour-ui.test.tsx).
      handled: Object.fromEntries(activeChapter().emails.map((e) => [e.id, "reply"])),
      events: [],
    });
    render(<BlackBerry />);
    fireEvent.click(screen.getByRole("button", { name: /End /i }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(useGame.getState().block).not.toBe(invitation.block);
  });
  it("confirms unanswered invitations before ending the block", () => {
    render(<BlackBerry />);
    fireEvent.click(screen.getByRole("button", { name: /End /i }));
    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByText(invitation.title, { exact: false })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Go back" }));
    expect(useGame.getState().block).toBe(invitation.block);
  });
});
