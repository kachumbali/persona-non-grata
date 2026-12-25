import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { Conversation } from "./components/Conversation";
import { PlanningDesk } from "./components/PlanningDesk";
import { topicsFor } from "./dialogues";
import { useGame } from "./store";

const character = { title: "Mx", name: "Tester", portrait: "diplomat-1", bio: "", traits: [] };

beforeEach(() => {
  useGame.getState().start(character);
});

describe("the conversation window", () => {
  it("is a dialog named after the person, and says what a reply changed", () => {
    useGame.setState({
      selectedNpc: "maxim",
      storyFlags: ["dialogue:maxim:future"],
    });
    render(<Conversation />);
    const dialog = screen.getByRole("dialog", { name: "Maxim" });
    expect(within(dialog).getByLabelText("Conversation")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /master checklist\? · Free/ }));
    fireEvent.click(screen.getByRole("button", { name: /Perfect\. Don't change a thing/ }));
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("What this changes");
    expect(status).toHaveTextContent("Maxim will remember this");
    expect(status).toHaveTextContent("end of this block");
    fireEvent.click(screen.getByRole("button", { name: "Leave" }));
    expect(useGame.getState().selectedNpc).toBeNull();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("asks before displacing routine work", () => {
    useGame.setState({ selectedNpc: "anselm", day: 3, block: 0 });
    useGame.setState({ storyFlags: ["dialogue:anselm:networking"] });
    render(<Conversation />);
    fireEvent.click(screen.getByRole("button", { name: /Who is the promising young voice/ }));
    fireEvent.click(screen.getByRole("button", { name: /I'll quote you at the reception/ }));
    expect(useGame.getState().pending).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Yes, assign" }));
    expect(useGame.getState().pending[0]!.overload).toBe(true);
  });

  it("offers only small talk when every topic is finished", () => {
    act(() => {
      useGame.setState({
        selectedNpc: "maxim",
        storyFlags: topicsFor("maxim").map((topic) => `dialogue:maxim:${topic.id}`),
      });
    });
    render(<Conversation />);
    expect(screen.getByRole("dialog")).toHaveTextContent("I have nothing on the checklist");
    expect(screen.queryByRole("button", { name: /·\s(Free|1 DP)$/ })).not.toBeInTheDocument();
  });
});

describe("the planning desk", () => {
  it("shows the reduced cost and who did the groundwork", () => {
    useGame.setState({
      storyFlags: ["groundwork:programme.first-draft", "groundwork-by:programme.first-draft:maxim"],
    });
    render(<PlanningDesk />);
    fireEvent.change(screen.getByLabelText("Visit arrangement"), {
      target: { value: "programme" },
    });
    expect(screen.getByLabelText("Next step")).toHaveTextContent(
      "2 → 1 DP · groundwork with Maxim",
    );
  });
});
