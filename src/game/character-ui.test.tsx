import { afterEach, beforeEach, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CharacterBuilder } from "./components/CharacterBuilder";
import { Conversation } from "./components/Conversation";
import { useGame } from "./store";

beforeEach(() =>
  useGame
    .getState()
    .start({ title: "Mx", name: "Test", portrait: "diplomat-1", bio: "", traits: [] }),
);
afterEach(cleanup);

it("requires a flaw and limits the personnel file to four traits", () => {
  render(<CharacterBuilder />);
  fireEvent.change(screen.getByPlaceholderText("Surname"), { target: { value: "Tester" } });
  expect(screen.getByRole("button", { name: /Accept posting/ })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: /Reply-All Reflex/ }));
  expect(screen.getByRole("button", { name: /Accept posting/ })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: /Brussels Brain/ }));
  fireEvent.click(screen.getByRole("button", { name: /Compulsive Démarche/ }));
  fireEvent.click(screen.getByRole("button", { name: /Name-dropper/ }));
  expect(screen.getByRole("button", { name: /Secret Novelist/ })).toBeDisabled();
});
it("lets Personnel fill in a file that can be sent at once", () => {
  render(<CharacterBuilder />);
  for (let i = 0; i < 20; i++) {
    fireEvent.click(screen.getByText("Let Personnel decide"));
    expect(screen.getByText("Send them")).toBeEnabled();
    expect(screen.getByText(/^Accept posting/)).toBeEnabled();
  }
});
it("keeps the current topic and its result visible after a reply is queued", () => {
  useGame.setState({ selectedNpc: "anselm", day: 3, block: 0 });
  render(<Conversation />);
  fireEvent.click(screen.getByRole("button", { name: /Who is the promising young voice/ }));
  fireEvent.click(screen.getByRole("button", { name: /I'll quote you at the reception/ }));
  const confirm = screen.queryByRole("button", { name: "Yes, assign" });
  if (confirm) fireEvent.click(confirm);
  expect(screen.getByRole("status")).toHaveTextContent("end of this part of the day");
  expect(screen.getByRole("status")).toHaveTextContent("Anselm glows");
  expect(screen.getByRole("dialog", { name: /Anselm/ })).toBeInTheDocument();
});
it("only shows a tagged conversation choice to an eligible character", () => {
  useGame.setState({ selectedNpc: "pavel", storyFlags: ["dialogue:pavel:ambassadors"] });
  const { rerender } = render(<Conversation />);
  expect(screen.queryByRole("button", { name: /\[Name-dropper\]/ })).not.toBeInTheDocument();
  act(() => {
    useGame.setState({ character: { ...useGame.getState().character!, traits: ["namedrop"] } });
  });
  rerender(<Conversation />);
  expect(
    screen.getAllByRole("button").some((button) => button.textContent?.includes("[Name-dropper]")),
  ).toBe(true);
});
