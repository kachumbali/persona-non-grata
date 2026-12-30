import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { GameScreen } from "./components/GameScreen";
import { activeChapter } from "./chapters";
import { emptyProgress } from "./mission";
import { useGame } from "./store";
import { useUi } from "./ui";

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
const more = () => fireEvent.click(screen.getByRole("button", { name: "More to do" }));
/** Open the list and take the entry with this title. */
const go = (name: RegExp) => {
  more();
  fireEvent.click(
    within(screen.getByRole("region", { name: "What now?" })).getByRole("button", { name }),
  );
};

beforeEach(() => {
  useGame.getState().start(character);
  useUi.getState().clear();
  useUi.getState().clearTask();
  useGame.setState({ pressDay: 1, pressDismissedDay: 1 });
  at(1, 0, { handled: allRead() });
});
afterEach(cleanup);

describe("What now?", () => {
  it("shows the first thing in one line, and two more on demand", () => {
    at(1, 1, { handled: {} });
    render(<GameScreen />);
    const items = () =>
      within(screen.getByRole("region", { name: "What now?" }))
        .getAllByRole("button")
        .filter((b) => b.dataset["primary"]);
    expect(items()).toHaveLength(1);
    more();
    expect(items()).toHaveLength(3);
    expect(items().map((b) => b.dataset["primary"])).toEqual(["true", "false", "false"]);
  });

  it("lets the first call ring instead of covering the town", () => {
    const event = chapter.campaign.events.find((e) => !e.location && e.npc === "protocol")!;
    useGame.setState({ events: [event] });
    render(<GameScreen />);
    expect(screen.queryByRole("dialog")).toBeNull();
    const map = screen.getByRole("region", { name: "Town map" });
    fireEvent.click(within(map).getByRole("button", { name: `Answer: ${event.title}` }));
    expect(screen.getByRole("dialog")).toHaveTextContent(event.title);
  });

  it("reopens a pop-up that was put off", () => {
    at(1, 1, { handled: allRead() });
    const event = chapter.campaign.events.find((e) => !e.location)!;
    useGame.setState({ events: Array(4).fill(event) });
    render(<GameScreen />);
    fireEvent.click(screen.getByRole("button", { name: /Deal with it later/ }));
    expect(screen.queryByRole("dialog")).toBeNull();
    go(/Answer:/);
    expect(screen.getByRole("dialog")).toHaveTextContent(event.title);
  });

  it("opens the visit plan with the task preselected", () => {
    at(1, 0, {
      missionSteps: { ...emptyProgress(), clearance: ["note-verbale"] },
    });
    render(<GameScreen />);
    go(/Arrange:/);
    const pressed = (group: string) =>
      within(screen.getByRole("group", { name: group }))
        .getAllByRole("button")
        .find((b) => b.getAttribute("aria-pressed") === "true");
    expect(pressed("What?")).toHaveTextContent(chapter.manifest.missionTasks["programme"]!);
    expect(pressed("Who?")).toHaveTextContent("You");
  });

  it("opens the travel confirmation for another town address", () => {
    at(1, 1, { handled: {}, location: "ministry" });
    render(<GameScreen />);
    go(/Return to the embassy/);
    expect(screen.getByRole("alertdialog")).toHaveTextContent(/Travel to .*Embassy/);
  });

  it("opens the phone diary for an invitation, and the Démarches tab", () => {
    const invitation = chapter.invitations[0]!;
    at(invitation.day, invitation.block, { handled: allRead() });
    render(<GameScreen />);
    go(/Reply to the invitation/);
    expect(screen.getByLabelText("BlockBerry")).toBeInTheDocument();
    expect(useUi.getState().request).toBeNull();
    cleanup();
    const demarche = chapter.demarches.instructions[0]!;
    at(demarche.deadlineDay, demarche.deadlineBlock, {
      storyOutcomes: Object.fromEntries(
        chapter.invitations.map((i) => [i.id, { status: "missed" }]),
      ),
    });
    render(<GameScreen />);
    go(/Deliver:/);
    expect(screen.getByLabelText("Démarche board")).toBeInTheDocument();
  });

  it("ends the block from the panel, showing what happened first", () => {
    render(<GameScreen />);
    act(() => {
      useGame.setState({
        pending: [
          {
            id: "rest",
            kind: "work",
            timeCost: 4,
            source: "Personal time",
            text: "A quiet break restores you.",
            effects: { confidence: 2 },
          },
        ],
        missionSteps: { ...useGame.getState().missionSteps },
      });
    });
    fireEvent.click(screen.getByRole("button", { name: /End morning/ }));
    const phone = screen.getByLabelText("BlockBerry");
    const recap = within(phone).getByLabelText("What happened");
    expect(within(recap).getByLabelText("Goodwill changes")).toHaveTextContent(
      /HQ \d+ → \d+ \(\+2\)Personal time: A quiet break/,
    );
    const condition = within(phone).getByText("Your condition");
    expect(
      recap.compareDocumentPosition(condition) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(condition.closest("details")).not.toHaveAttribute("open");
  });

  it("says which day it is and how many remain on a new morning", () => {
    at(1, 3);
    render(<GameScreen />);
    fireEvent.click(screen.getByRole("button", { name: /End evening/ }));
    expect(screen.getByLabelText("What happened")).toHaveTextContent(
      "Day 2 of 15. 13 days remain.",
    );
  });

  it("shows mission progress in steps and pace", () => {
    render(<GameScreen />);
    fireEvent.click(
      screen.getByRole("button", { name: "Ministerial visit · 0 of 13 steps · on track" }),
    );
    const panel = screen.getByRole("dialog", { name: "The Minister lands in 14 days" });
    expect(within(panel).getAllByRole("img", { name: /^0 of \d steps done$/ })).toHaveLength(4);
  });
});
