import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { Conversation } from "./components/Conversation";
import { PlanningDesk } from "./components/PlanningDesk";
import { topicsFor } from "./dialogues";
import { capacityLedger } from "./economy";
import { campaign } from "./rules";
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
    expect(status).toHaveTextContent("end of this part of the day");
    fireEvent.click(screen.getByRole("button", { name: "Leave" }));
    expect(useGame.getState().selectedNpc).toBeNull();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("asks before displacing routine work", () => {
    useGame.setState({ selectedNpc: "anselm", day: 3, block: 0 });
    useGame.setState({ storyFlags: ["dialogue:anselm:networking"] });
    render(<Conversation />);
    fireEvent.click(screen.getByRole("button", { name: /Cut it to one page/ }));
    expect(useGame.getState().pending).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Yes, assign" }));
    expect(useGame.getState().pending[0]!.overload).toBe(true);
  });

  const spent = (timeCost: number) => ({
    id: "meeting",
    kind: "work" as const,
    source: "Meeting",
    text: "",
    effects: {},
    timeCost,
    done: true,
  });

  const visaQueue = {
    selectedNpc: "ines",
    day: 2,
    block: 0,
    storyFlags: ["dialogue:ines:consular"],
  };

  it("lets the player talk without any points left", () => {
    useGame.setState({ ...visaQueue, pending: [spent(4)] });
    render(<Conversation />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /A painting of what/ }));
    const hang = screen.getByRole("button", { name: /Hang it in the lobby/ });
    expect(hang).toHaveTextContent("Free for you, 1 point of Ines");
    fireEvent.click(hang);
    expect(screen.getByRole("status")).toHaveTextContent("becomes the embassy mascot");
    expect(screen.getByRole("status")).toHaveTextContent("Ines is busy with it now");
    const ledger = capacityLedger(useGame.getState().pending, 0);
    expect(ledger.find((row) => row.id === "self")!.used).toBe(4);
    expect(ledger.find((row) => row.id === "ines")!.used).toBe(1);
  });

  it("gives the work to the colleague who does it", () => {
    useGame.setState({ ...visaQueue, block: 1, storyFlags: ["dialogue:ines:queue"] });
    render(<Conversation />);
    fireEvent.click(screen.getByRole("button", { name: /Send Maxim to wave/ }));
    if (screen.queryByRole("button", { name: "Yes, assign" }))
      fireEvent.click(screen.getByRole("button", { name: "Yes, assign" }));
    const ledger = capacityLedger(useGame.getState().pending, 1);
    expect(ledger.find((row) => row.id === "maxim")!.used).toBe(1);
    expect(ledger.find((row) => row.id === "ines")!.used).toBe(0);
  });

  it("says before the click when the colleague has no time for it", () => {
    const task = { ...spent(0), id: "task", worker: "ines", overload: true };
    useGame.setState({ ...visaQueue, pending: [task] });
    render(<Conversation />);
    expect(screen.getByRole("button", { name: /Fast-track him/ })).toBeDisabled();
    expect(screen.getByText("Ines has no time left for that.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Same queue as everyone/ })).toBeEnabled();
  });

  it("never offers an answer that does nothing", () => {
    for (const { id } of campaign().characters)
      for (const block of [0, 1, 2, 3])
        for (const used of [0, 4]) {
          useGame.getState().start(character);
          useGame.setState({ day: 3, block, events: [], pending: used ? [spent(used)] : [] });
          useGame.getState().selectNpc(id);
          const answers = render(<Conversation />).queryAllByRole("button", {
            name: /· Free/,
          });
          cleanup();
          for (const index of answers.keys()) {
            useGame.setState({
              pending: used ? [spent(used)] : [],
              selectedNpc: id,
              planError: "",
            });
            render(<Conversation />);
            const answer = screen.queryAllByRole("button", { name: /· Free/ })[index]!;
            if (!(answer as HTMLButtonElement).disabled) {
              const before = document.body.innerHTML;
              fireEvent.click(answer);
              expect(useGame.getState().planError, `${id}: ${answer.textContent}`).toBe("");
              expect(document.body.innerHTML).not.toBe(before);
            }
            cleanup();
          }
        }
  }, 60_000);

  it("shows the earlier answer again instead of buttons that do nothing", () => {
    useGame.setState({
      selectedNpc: "ines",
      day: 2,
      block: 0,
      storyFlags: ["dialogue:ines:consular"],
    });
    const first = render(<Conversation />);
    fireEvent.click(screen.getByRole("button", { name: /Same queue as everyone/ }));
    first.unmount();
    render(<Conversation />);
    expect(screen.getByRole("status")).toHaveTextContent("possibly decent");
    expect(screen.queryByRole("button", { name: /Fast-track him/ })).not.toBeInTheDocument();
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
