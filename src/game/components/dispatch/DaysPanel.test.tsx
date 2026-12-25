import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { activeChapter } from "../../chapters";
import * as rules from "../../dispatch/rules";
import { dispatchPack, useDispatch } from "../../dispatch/store";
import { initSaves } from "../../saves";
import { TitleScreen } from "../TitleScreen";

const pack = dispatchPack();
const panel = () => within(screen.getByRole("region", { name: /Send people to jobs/ }));
const show = (onDays?: () => void) =>
  render(<TitleScreen onNew={() => {}} onLoad={() => {}} {...(onDays ? { onDays } : {})} />);

beforeEach(() => {
  localStorage.clear();
  initSaves();
  useDispatch.setState({ game: rules.newGame(pack), tips: [] });
});
afterEach(cleanup);

describe("the new days on the title screen", () => {
  it("offers them above the save slots and says that careers are not touched", () => {
    const onDays = vi.fn();
    show(onDays);
    expect(panel().getByText(/Your careers below stay as they are/)).toBeInTheDocument();
    fireEvent.click(panel().getByRole("button", { name: "Play Days 1 to 3" }));
    expect(onDays).toHaveBeenCalled();
  });

  it("goes on with a game that has started, or starts again", () => {
    const onDays = vi.fn();
    const morning = rules.begin(pack, rules.choose(pack, rules.newGame(pack), pack.faces[0]!));
    useDispatch.setState({ game: { ...morning, seen: ["permit/sola/0"] } });
    show(onDays);
    fireEvent.click(panel().getByRole("button", { name: "Continue on Day 1" }));
    expect(onDays).toHaveBeenCalledTimes(1);
    expect(useDispatch.getState().game.phase).toBe("fax");
    fireEvent.click(panel().getByRole("button", { name: "Start again" }));
    expect(onDays).toHaveBeenCalledTimes(2);
    expect(useDispatch.getState().game).toMatchObject({ phase: "who", seen: ["permit/sola/0"] });
  });

  it("is not there where nobody can open it or the chapter has no jobs", () => {
    show();
    expect(screen.queryByText(/Send people to jobs/)).toBeNull();
    cleanup();
    const chapter = activeChapter();
    const jobs = chapter.dispatch!;
    delete chapter.dispatch;
    try {
      act(() => void show(() => {}));
      expect(screen.queryByText(/Send people to jobs/)).toBeNull();
    } finally {
      chapter.dispatch = jobs;
    }
  });
});
