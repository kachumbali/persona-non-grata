import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { BlackBerry } from "./BlackBerry";
import { Crisis } from "./Crisis";
import { Interruption } from "./Interruption";
import { activeChapter } from "../chapters";
import { useGame } from "../store";

const chapter = activeChapter();
const character = { title: "Mx", name: "Test", portrait: "diplomat-1", bio: "", traits: [] };
const at = (day: number, block: number, extra = {}) =>
  useGame.setState({
    day,
    block,
    minute: chapter.manifest.blocks[block]!.time,
    pending: [],
    ...extra,
  });
const card = (name: string) => within(screen.getByRole("region", { name }));
const rescue = (name: string) => card(name).getByRole("button", { name: /Rescu/ });

beforeEach(() => {
  useGame.getState().start(character);
  at(5, 1);
});
afterEach(cleanup);

describe("crisis dialog", () => {
  it("opens with the rule and three cards, and offers no favour nobody owes", () => {
    render(<Crisis />);
    expect(screen.getByText("You cannot save everything. 2 DP each.")).toBeInTheDocument();
    expect(screen.queryByText(/nobody volunteers/)).toBeNull();
    expect(screen.getAllByRole("region")).toHaveLength(3);
    expect(card("Keep the secure fax running").getByText(/never rise above 88/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Use favour/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Commit · 0 DP" })).toBeDisabled();
  });

  it("will not save everything, and commits the choice", () => {
    render(<Crisis />);
    fireEvent.click(rescue("Keep the secure fax running"));
    fireEvent.click(rescue("Save Ketu’s cold store"));
    const third = rescue("Light the consular hall");
    expect(third).toBeDisabled();
    expect(third).toHaveAccessibleDescription("You cannot save everything.");
    expect(rescue("Keep the secure fax running")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Commit · 4 DP" }));
    expect(useGame.getState().pending[0]!.crisis).toMatchObject({
      saved: ["secure-fax", "kitchen"],
    });
  });

  it("offers an owed favour at no DP", () => {
    useGame.setState({ favours: { owedToYou: { "port-officer": 1 }, youOwe: {} } });
    render(<Crisis />);
    fireEvent.click(
      screen.getByRole("button", { name: "Use favour: Mira lends a harbour floodlight · 0 DP" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Commit · 0 DP" }));
    expect(useGame.getState().pending[0]!.crisis).toMatchObject({ favour: "consular-queue" });
  });

  it("explains the surcharge", () => {
    at(7, 2, { storyFlags: ["crisis:power-cut:lost:kitchen"] });
    render(<Crisis />);
    expect(screen.getByText("You cannot save everything. 3 DP each.")).toBeInTheDocument();
    expect(screen.getByText(/One more than usual: nobody volunteers/)).toHaveTextContent(
      "Save Ketu’s cold store",
    );
  });

  it("can be put off and opened again from the red badge, and hides the story pop-up", () => {
    const event = chapter.campaign.events.find((e) => !e.location)!;
    useGame.setState({ events: [event, event] });
    render(
      <>
        <Interruption />
        <Crisis />
      </>,
    );
    expect(screen.queryByText(event.title)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Deal with it later/ }));
    const badge = document.querySelector<HTMLButtonElement>(".interrupt-badge")!;
    expect(badge).toHaveTextContent("One socket at a time");
    fireEvent.click(badge);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("shows the ceiling as a notch on the orb", () => {
    useGame.setState({ storyFlags: ["crisis:power-cut:lost:secure-fax"] });
    render(<BlackBerry />);
    expect(
      screen.getByRole("img", { name: "Cannot rise above 88: One socket at a time" }),
    ).toBeInTheDocument();
  });

  it("says what a promotion needs and where each meter stands", () => {
    useGame.setState({ meters: { confidence: 88, goodwill: 72, morale: 16, sanity: 50 } });
    render(<Crisis />);
    expect(screen.getByText(/A promotion needs/)).toHaveTextContent(
      "HQ 65 (now 88) · Host 50 (now 72) · Morale 20 (now 16)",
    );
  });
});
