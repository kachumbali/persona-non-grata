import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CityMap } from "./components/CityMap";
import { Interruption } from "./components/Interruption";
import { PlaceScene } from "./components/PlaceScene";
import { campaign, type PendingDecision } from "./rules";
import { useGame } from "./store";

beforeEach(() => {
  useGame
    .getState()
    .start({ title: "Mx", name: "Test", portrait: "diplomat-1", bio: "", traits: [] });
  useGame.setState({ events: [], pending: [] });
});
afterEach(cleanup);
const openPeople = () => fireEvent.click(screen.getByRole("button", { name: /^Everyone here/ }));

const talk = (worker: string): PendingDecision => ({
  id: `conversation-${worker}-general`,
  kind: "dialogue",
  source: "Conversation",
  text: "A word.",
  effects: {},
  timeCost: 0,
  worker,
});

describe("place screens follow the clock", () => {
  it("puts five people in the room, and the whole embassy behind the head count", () => {
    render(<PlaceScene onLeave={() => {}} />);
    expect(screen.getAllByRole("button", { name: /^Talk to / })).toHaveLength(5);
    openPeople();
    expect(screen.getAllByRole("button", { name: /^Talk to / })).toHaveLength(9);
    expect(screen.getByRole("button", { name: "Talk to Anselm Voss-Rietveld" })).toBeVisible();
    expect(screen.queryByText("Not here now:")).toBeNull();
  });

  it("shows who has gone home in the evening", () => {
    useGame.setState({ block: 3 });
    render(<PlaceScene onLeave={() => {}} />);
    openPeople();
    expect(screen.queryByRole("button", { name: "Talk to Anselm Voss-Rietveld" })).toBeNull();
    expect(screen.getByRole("button", { name: /Talk to Pavel/ })).toBeVisible();
    expect(screen.getByText("Not here now:").parentElement).toHaveTextContent(
      "Anselm Voss-Rietveld (back in the morning)",
    );
  });

  it("says when nobody is there and offers no lead hotspot", () => {
    useGame.setState({
      day: 2,
      block: 0,
      location: "bar",
      completedEvents: ["supplier"],
      storyOutcomes: { supplier: { status: "chosen", choice: "check" } },
    });
    render(<PlaceScene onLeave={() => {}} />);
    expect(screen.getByText("Nobody is here this morning.")).toBeVisible();
    openPeople();
    expect(screen.getByText("Marcel Deux").parentElement).toHaveTextContent(
      "has business with you (The generous supplier: part II): from midday.",
    );
    expect(screen.queryByRole("button", { name: /Follow up:/ })).toBeNull();
  });
});

describe("travel", () => {
  it("says who will be there on arrival, which is this block", () => {
    useGame.setState({ block: 3 });
    render(<CityMap onEnter={() => {}} />);
    fireEvent.click(
      screen.getAllByRole("button", {
        name: /Travel to Foreign Ministry.*closed, opens in the morning/,
      })[0]!,
    );
    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      "You arrive this evening. Nobody is in: closed, opens in the morning.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Stay here" }));
    fireEvent.click(screen.getAllByRole("button", { name: /Travel to The Quiet Amendment/ })[0]!);
    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      "You arrive this evening. In then: Marcel Deux, Sofia da Costa.",
    );
  });
});

describe("the store", () => {
  it("refuses talk with someone who has gone and will not open them", () => {
    useGame.setState({ block: 3 });
    expect(useGame.getState().queue(talk("anselm"))).toBe(false);
    expect(useGame.getState().planError).toBe(
      "Anselm Voss-Rietveld is not here this evening: back in the morning.",
    );
    useGame.getState().selectNpc("anselm");
    expect(useGame.getState().selectedNpc).toBeNull();
    expect(useGame.getState().metPeople).not.toContain("anselm");
    expect(useGame.getState().queue(talk("pavel"))).toBe(true);
  });

  it("refuses a location lead while its owner is out", () => {
    useGame.setState({
      day: 2,
      block: 0,
      location: "bar",
      completedEvents: ["supplier"],
      storyOutcomes: { supplier: { status: "chosen", choice: "check" } },
    });
    const lead = {
      id: "event-supplier-followup",
      kind: "event" as const,
      source: "Lead",
      text: "",
      effects: {},
      eventId: "supplier-followup",
      eventChoice: "transparent",
      timeCost: 1,
      location: "bar",
    };
    expect(useGame.getState().queue(lead)).toBe(false);
    expect(useGame.getState().planError).toContain("from midday");
    useGame.setState({ block: 1 });
    expect(useGame.getState().queue(lead)).toBe(true);
  });
});

describe("pop-ups", () => {
  const event = (id: string) => campaign().events.find((e) => e.id === id)!;

  it("speaks in person when the caller is in the room, and by phone otherwise", () => {
    useGame.setState({ day: 2, events: [event("cookies")], location: "eu" });
    render(<Interruption />);
    expect(screen.getByText("In person · Celeste Norren")).toBeVisible();
    expect(screen.getByRole("dialog")).toHaveTextContent("Celeste intercepts you");
    cleanup();
    useGame.setState({ block: 3 });
    useGame.setState({ events: Array(4).fill(event("cookies")) });
    render(<Interruption />);
    expect(screen.getByText("Phone call · Celeste Norren")).toBeVisible();
  });
});
