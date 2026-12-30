import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Meal } from "./components/Meal";
import { useGame } from "./store";
import { useUi } from "./ui";

const agreed = (guest: string) => {
  useGame.setState({
    outings: [
      { id: 1, guest, venue: "local", day: 1, block: 1, by: "call", state: "agreed", reply: "" },
    ],
  });
  useUi.setState({ table: 1 });
};
beforeEach(() => {
  useGame
    .getState()
    .start({ title: "Mx", name: "Test", portrait: "diplomat-1", bio: "", traits: [] });
  useGame.setState({ events: [], pending: [], block: 1 });
});
afterEach(cleanup);

describe("what is said over a meal", () => {
  it("plays Ketu's scene at the table; the answer itself costs nothing more", () => {
    agreed("ketu");
    render(<Meal />);
    fireEvent.click(screen.getByRole("button", { name: /^Take a taxi there/ }));
    expect(screen.getByText("Soup with conditions")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /Give every ingredient a diplomatic alias/ }),
    );
    expect(screen.getByText(/Garlic becomes ‘aromatic liaison’/)).toBeInTheDocument();
    const social = useGame.getState().pending.find((p) => p.kind === "social");
    expect(social).toMatchObject({
      timeCost: 2,
      socialScene: { scene: "ketu-first-service", choice: "aliases" },
      flag: "outing-ketu-alias",
    });
  });
  it("goes on where the last meal with Ruth ended", () => {
    useGame.setState({ storyFlags: ["social:journalist", "outing-ruth-denial"] });
    agreed("journalist");
    render(<Meal />);
    fireEvent.click(screen.getByRole("button", { name: /^Take a taxi there/ }));
    expect(screen.getByText("A correction, of sorts")).toBeInTheDocument();
    expect(screen.getByText(/Embassy Denies Everything Before Lunch/)).toBeInTheDocument();
  });
});
