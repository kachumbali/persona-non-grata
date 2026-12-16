import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PlanningDesk } from "./components/PlanningDesk";
import { useGame } from "./store";

beforeEach(() => {
  useGame
    .getState()
    .start({ title: "Mx", name: "Test", portrait: "diplomat-1", bio: "", traits: [] });
  useGame.setState({ events: [], pending: [] });
});
afterEach(cleanup);

describe("hospitality scenes in the diary", () => {
  it("shows Ketu's outing and schedules the chosen reply without another DP charge", () => {
    render(<PlanningDesk />);
    fireEvent.change(screen.getByLabelText("Social guest"), { target: { value: "ketu" } });
    fireEvent.change(screen.getByLabelText("Social venue"), { target: { value: "local" } });

    expect(screen.getByText("Soup with conditions")).toBeInTheDocument();
    expect(screen.getByText(/Talking adds no DP/)).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /Give every ingredient a diplomatic alias/ }),
    );

    expect(screen.getByText(/Garlic becomes ‘aromatic liaison’/)).toBeInTheDocument();
    const social = useGame.getState().pending.find((decision) => decision.kind === "social");
    expect(social?.timeCost).toBe(2);
    expect(social?.socialScene).toEqual({ scene: "ketu-first-service", choice: "aliases" });
    expect(social?.flag).toBe("outing-ketu-alias");

    fireEvent.click(screen.getByTitle("Remove commitment", { exact: true }));
    expect(useGame.getState().pending.some((decision) => decision.kind === "social")).toBe(false);
    expect(screen.queryByText(/Your scheduled reply:/)).not.toBeInTheDocument();
  });

  it("shows Ruth the follow-up caused by the player's first answer", () => {
    useGame.setState({ storyFlags: ["social:journalist", "outing-ruth-denial"] });
    render(<PlanningDesk />);
    fireEvent.change(screen.getByLabelText("Social guest"), { target: { value: "journalist" } });

    expect(screen.getByText("A correction, of sorts")).toBeInTheDocument();
    expect(screen.getByText(/Embassy Denies Everything Before Lunch/)).toBeInTheDocument();
    expect(screen.getByText(/Ruth Vale remembers your last outing/)).toBeInTheDocument();
  });
});
