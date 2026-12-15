import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { useGame } from "../store";
import { WhoIsWho } from "./WhoIsWho";
afterEach(cleanup);
describe("Who is who", () => {
  it("shows met people but leaves undiscovered details unknown", () => {
    useGame
      .getState()
      .start({ title: "Mx", name: "Tester", portrait: "diplomat-1", bio: "", traits: [] });
    useGame.getState().selectNpc("anselm");
    render(<WhoIsWho />);
    expect(screen.getByText("Anselm Voss-Rietveld")).toBeInTheDocument();
    expect(screen.getByText(/Traits: Credits self, \?/)).toBeInTheDocument();
    expect(screen.getByText(/Wants: \?/)).toBeInTheDocument();
    expect(screen.queryByText("Pavel Oskarsen", { selector: "strong" })).not.toBeInTheDocument();
  });
  it("shows who remembers a choice and when the follow-up arrives", () => {
    useGame
      .getState()
      .start({ title: "Mx", name: "Tester", portrait: "diplomat-1", bio: "", traits: [] });
    useGame.setState({
      day: 2,
      storyFlags: ["promise-anselm-quote"],
      storyFlagDays: { "promise-anselm-quote": 2 },
    });
    render(<WhoIsWho />);
    const reminders = screen.getByLabelText("Remembered choices");
    expect(reminders).toHaveTextContent("Anselm Voss-Rietveld");
    expect(reminders).toHaveTextContent("The promised quotation");
    expect(reminders).toHaveTextContent("From Day 3 at Embassy");
  });
  it("shows the bio of a met person", () => {
    useGame
      .getState()
      .start({ title: "Mx", name: "Tester", portrait: "diplomat-1", bio: "", traits: [] });
    useGame.getState().selectNpc("anselm");
    render(<WhoIsWho />);
    expect(screen.getByText(/On his first posting, Anselm has drafted/)).toBeInTheDocument();
  });
});
