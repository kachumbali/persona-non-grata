import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { PlaceScene } from "./components/PlaceScene";
import { StaffButton } from "./components/StaffPoints";
import { TickBox } from "./components/TickBox";
import { useGame } from "./store";
import { useUi } from "./ui";

beforeEach(() => {
  useGame
    .getState()
    .start({ title: "Mx", name: "Tester", portrait: "diplomat-1", bio: "", traits: [] });
  useGame.getState().arrive([]);
});

function Example() {
  const [on, setOn] = useState(false);
  return (
    <TickBox checked={on} onChange={setOn}>
      Take the taxi
    </TickBox>
  );
}

describe("the tick box", () => {
  it("can be ticked by its words as well as by the box", () => {
    render(<Example />);
    const box = screen.getByRole("checkbox", { name: "Take the taxi" });
    fireEvent.click(screen.getByText("Take the taxi"));
    expect(box).toBeChecked();
    fireEvent.click(box);
    expect(box).not.toBeChecked();
  });
  it("is the only tick box in the game", () => {
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
        f.isDirectory() ? files(join(dir, f.name)) : [join(dir, f.name)],
      );
    const raw = files(join(process.cwd(), "src/game/components")).filter(
      (f) =>
        f.endsWith(".tsx") &&
        !f.endsWith("TickBox.tsx") &&
        /type="(checkbox|radio)"/.test(readFileSync(f, "utf8")),
    );
    expect(raw).toEqual([]);
  });
});

describe("the points of the colleagues", () => {
  it("stand under everybody in the embassy", () => {
    render(<PlaceScene onLeave={() => {}} />);
    const people = screen
      .getAllByRole("button", { name: /^Talk to/ })
      .filter((b) => b.className.includes("scene-person"));
    expect(people.length).toBeGreaterThan(0);
    for (const person of people) expect(person).toHaveAccessibleDescription(/free|Busy/);
  });
  it("are one tap away from the bottom bar, wherever the player is", () => {
    useGame.setState({ location: "ministry" });
    useGame.getState().sendTeam("permit", "sola");
    render(<StaffButton />);
    fireEvent.click(screen.getByRole("button", { name: /^Your team: \d+ points free/ }));
    const list = within(screen.getByRole("dialog")).getByRole("list", { name: "Your team" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(9);
    const sola = within(list)
      .getAllByRole("listitem")
      .find((row) => row.textContent?.includes("Sola"))!;
    expect(sola).toHaveTextContent("On a job");
  });
  it("lead to a talk with whoever is tapped", () => {
    render(<StaffButton />);
    fireEvent.click(screen.getByRole("button", { name: /^Your team/ }));
    fireEvent.click(screen.getByRole("button", { name: "Talk to Ines Thibault-Lund" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(useUi.getState().request).toMatchObject({ target: "talk", id: "ines" });
  });
  it("do not offer a talk with somebody who is not there", () => {
    useGame.getState().sendTeam("permit", "sola");
    const { unmount } = render(<StaffButton />);
    fireEvent.click(screen.getByRole("button", { name: /^Your team/ }));
    expect(screen.queryByRole("button", { name: /Talk to Sola/ })).not.toBeInTheDocument();
    unmount();
    useGame.setState({ location: "ministry" });
    render(<StaffButton />);
    fireEvent.click(screen.getByRole("button", { name: /^Your team/ }));
    expect(screen.queryByRole("button", { name: /^Talk to/ })).not.toBeInTheDocument();
  });
});
