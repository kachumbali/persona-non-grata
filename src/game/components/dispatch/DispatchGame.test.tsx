import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as rules from "../../dispatch/rules";
import type { DispatchState } from "../../dispatch/rules";
import { dispatchPack, useDispatch } from "../../dispatch/store";
import { DispatchGame } from "./DispatchGame";

const pack = dispatchPack();
/** With reduced motion everything is shown at once, which keeps these tests short. */
const reducedMotion = (matches: boolean) =>
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (media: string) => ({
      matches,
      media,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const game = () => useDispatch.getState().game;
const town = () => rules.begin(pack, rules.choose(pack, rules.newGame(pack), pack.faces[0]!));
const sending = (s: DispatchState, sent: Record<string, string>) =>
  Object.entries(sent).reduce((now, [job, who]) => rules.send(pack, now, job, who), s);
/** Open the game at this point. */
const open = (state: DispatchState, onMenu = () => {}) => {
  useDispatch.setState({ game: state });
  return render(<DispatchGame onMenu={onMenu} />);
};
const everybody = { permit: "anselm", diesel: "sola", plaque: "bianca" };
/** Play on with first answers until the test is true. */
const until = (s: DispatchState, stop: (s: DispatchState) => boolean): DispatchState => {
  for (let i = 0; i < 200 && !stop(s); i++) {
    if (s.phase === "paper") s = rules.openTown(s);
    else if (s.phase === "town")
      s = rules.startDay(
        pack,
        sending(s, Object.fromEntries(rules.onDuty(pack, s).map((who, n) => [s.jobs[n]!, who]))),
      );
    else if (s.phase === "evening") s = rules.talkTo(pack, s, 0);
    else if (s.now?.waiting) s = rules.answer(pack, s, s.now.waiting[0]!.index);
    else s = rules.next(pack, s);
  }
  return s;
};

beforeEach(() => {
  localStorage.clear();
  reducedMotion(true);
  useDispatch.setState({ game: rules.newGame(pack), tips: [] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("starting", () => {
  it("asks who you are, lets Sola explain the job and opens the first morning", () => {
    render(<DispatchGame onMenu={() => {}} />);
    expect(screen.getByRole("heading", { name: "Who are you?" })).toBeInTheDocument();
    press(/Diplomat with braids/);
    expect(screen.getByText(/Good morning. I am Sola/)).toBeVisible();
    press("Let’s start");
    expect(screen.getByRole("heading", { name: /Day 1 of 3/ })).toBeInTheDocument();
    const jobs = within(screen.getByRole("list", { name: "Jobs today" }));
    expect(jobs.getAllByRole("button")).toHaveLength(4);
  });

  it("goes back to the main menu", () => {
    const onMenu = vi.fn();
    open(town(), onMenu);
    press("Main menu");
    expect(onMenu).toHaveBeenCalled();
  });
});

describe("the morning", () => {
  it("shows what a job is about, what happens if nobody goes, and who could go", () => {
    open(town());
    press(/Get the landing permit/);
    const sheet = screen.getByRole("dialog", { name: "Get the landing permit" });
    expect(sheet).toHaveTextContent("only until noon");
    expect(sheet).toHaveTextContent("If nobody goes: the plane still may not land.");
    fireEvent.click(within(sheet).getByRole("button", { name: /Sola.*Good.*secretary/ }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(game().sent).toEqual({ permit: "sola" });
    expect(screen.getByRole("button", { name: /landing permit.*Sola goes/ })).toBeInTheDocument();
  });

  it("goes from one job to the next without closing the sheet", () => {
    open(town());
    press(/Get the landing permit/);
    press("Next job");
    expect(screen.getByRole("dialog", { name: "Buy diesel for the embassy" })).toBeInTheDocument();
    press("Job before");
    expect(screen.getByRole("dialog", { name: "Get the landing permit" })).toBeInTheDocument();
  });

  it("says when somebody is already on another job, and takes a person back", () => {
    open(sending(town(), { diesel: "sola" }));
    press(/Get the landing permit/);
    expect(screen.getByRole("button", { name: /Sola.*now on: Buy diesel/ })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    press(/Buy diesel/);
    press("Send nobody");
    expect(game().sent).toEqual({});
  });

  it("shows a person with all jobs of the day", () => {
    open(town());
    press(/^Anselm/);
    const sheet = screen.getByRole("dialog", { name: "Anselm" });
    expect(within(sheet).getAllByRole("listitem")).toHaveLength(4);
    fireEvent.click(within(sheet).getByRole("button", { name: /Bako’s ceremony.*Good/ }));
    expect(game().sent).toEqual({ plaque: "anselm" });
  });

  it("starts the day only when somebody has a job, and names what is still open", () => {
    open(town());
    expect(screen.getByRole("button", { name: "Start the day" })).toBeDisabled();
    act(() => useDispatch.getState().send("permit", "sola"));
    expect(screen.getByRole("button", { name: "Start anyway" })).toBeEnabled();
    expect(screen.getByText(/Anselm and Bianca have nothing to do yet/)).toBeInTheDocument();
    act(() => useDispatch.getState().send("diesel", "bianca"));
    act(() => useDispatch.getState().send("plaque", "anselm"));
    expect(screen.getByText(/Nobody goes to “Talk to the journalist”/)).toBeInTheDocument();
    press("Start the day");
    expect(game().phase).toBe("steps");
  });
});

describe("a scene", () => {
  it("tells what happened, what you got and which number moved", () => {
    open(rules.startDay(pack, sending(town(), { plaque: "anselm" })));
    expect(screen.getByRole("heading", { name: "Go to Bako’s ceremony" })).toBeInTheDocument();
    expect(screen.getByText(/Anselm claps at the right moment/)).toBeVisible();
    const results = within(screen.getByRole("list", { name: "What you got" }));
    expect(results.getByText("Police escort")).toBeInTheDocument();
    expect(results.getByText("Ombrazia +1")).toBeInTheDocument();
    press("Next");
    expect(screen.getByRole("heading", { name: "The phone rings" })).toBeInTheDocument();
  });

  it("keeps the second half back until you press Next or have had time to read", () => {
    reducedMotion(false);
    vi.useFakeTimers();
    open(rules.startDay(pack, sending(town(), { plaque: "anselm" })));
    const end = () => screen.getByText(/Bako has the speech framed/);
    expect(end()).not.toBeVisible();
    // The number does not give the result away either.
    expect(screen.getByRole("button", { name: /^Ombrazia: 5 of 10/ })).toBeInTheDocument();
    press("Next");
    expect(end()).toBeVisible();
    expect(screen.getByRole("button", { name: /^Ombrazia: 6 of 10/ })).toBeInTheDocument();
    expect(game().step).toBe(0);
    act(() => useDispatch.getState().next());
    expect(game().step).toBe(1);
    act(() => vi.advanceTimersByTime(20_000));
    expect(screen.getByRole("button", { name: "“Yes. Hire the goat.”" })).toBeVisible();
  });

  it("ticks the adviser's list only when the result has been told", () => {
    reducedMotion(false);
    vi.useFakeTimers();
    open(rules.startDay(pack, sending(town(), { permit: "sola" })));
    expect(screen.getByRole("button", { name: /adviser’s list, 0 of 6/ })).toBeInTheDocument();
    press("Next");
    expect(screen.getByRole("button", { name: /adviser’s list, 1 of 6/ })).toBeInTheDocument();
    const results = within(screen.getByRole("list", { name: "What you got" }));
    expect(results.getByText("The plane")).toBeVisible();
    expect(results.getByText("Arranged.")).toBeInTheDocument();
  });

  it("waits for your answer and then shows what comes of it", () => {
    open(rules.next(pack, rules.startDay(pack, sending(town(), { plaque: "anselm" }))));
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
    press("“Yes. Hire the goat.”");
    expect(screen.getByText(/It is paid in carrots/)).toBeVisible();
    expect(screen.getByText("A goat works for us")).toBeInTheDocument();
    press("Next");
    expect(game().step).toBe(2);
  });

  it("shows the thing it is about, between the people", () => {
    const things = (state: DispatchState) => {
      const { container } = open(state);
      const count = container.querySelectorAll(".dp-people .dp-things img").length;
      cleanup();
      return count;
    };
    expect(things(rules.startDay(pack, sending(town(), { diesel: "sola" })))).toBe(1);
    expect(things(until(town(), (s) => s.phase === "visit"))).toBe(2);
    open(town());
    press(/Buy diesel for the embassy/);
    expect(document.querySelectorAll(".dp-strip .dp-things img")).toHaveLength(1);
  });

  it("is dark when the lights go out", () => {
    const { container } = open(rules.startDay(pack, sending(town(), { diesel: "anselm" })));
    expect(container.querySelector(".dp-tale")).toHaveAttribute("data-dark", "true");
  });

  it("says so when nobody went", () => {
    open(until(rules.startDay(pack, sending(town(), everybody)), (s) => !!s.now?.nobody));
    expect(screen.getByText("Nobody went")).toBeInTheDocument();
    expect(screen.getByText(/Embassy not ready, and not answering the phone/)).toBeVisible();
  });
});

describe("the evening and the next morning", () => {
  it("lets one person talk to you, and the newspaper opens the next day", () => {
    open(until(rules.startDay(pack, sending(town(), everybody)), (s) => s.phase === "evening"));
    expect(screen.getByRole("heading", { name: /evening of Day 1/ })).toBeInTheDocument();
    expect(
      within(screen.getByRole("list", { name: "What happened today" })).getAllByRole("listitem"),
    ).toHaveLength(4);
    press(/Ketu.*ginger cake/);
    press("“Director Ndao.”");
    press("Next");
    expect(screen.getByRole("heading", { name: "The Hesperian Herald" })).toBeInTheDocument();
    expect(screen.getByText(/Embassy not ready, and not answering/)).toBeInTheDocument();
    press("On to the jobs");
    expect(screen.getByRole("heading", { name: /Day 2 of 3/ })).toBeInTheDocument();
  });
});

describe("the adviser's list", () => {
  it("shows what is arranged, by whom, and what is still open", () => {
    open(rules.startDay(pack, sending(town(), { permit: "sola" })));
    press(/adviser’s list, 1 of 6/);
    const sheet = within(screen.getByRole("dialog", { name: "The adviser’s list" }));
    expect(sheet.getAllByRole("listitem")).toHaveLength(6);
    expect(sheet.getByText("Landing permit, signed").closest("li")).toHaveTextContent("Sola");
    expect(sheet.getByText("Nobody has tested the road")).toBeInTheDocument();
  });

  it("is followed by her note at every stop of the visit", () => {
    const s = until(town(), (x) => x.phase === "visit");
    open(s);
    const note = rules.marks(pack, s).find((m) => m.id === "plane")!.note;
    expect(screen.getByText(new RegExp(note.replace(/[.?()]/g, "\\$&")))).toBeVisible();
  });
});

describe("the end", () => {
  it("shows her notebook, the verdict and what is left to see, and starts again", () => {
    const s = until(town(), (x) => x.phase === "end");
    expect(s.over).toBeNull();
    open(s);
    expect(screen.getByText(rules.verdict(pack, s).stamp)).toBeInTheDocument();
    expect(
      within(screen.getByRole("list", { name: "Her notebook" })).getAllByRole("listitem"),
    ).toHaveLength(6);
    expect(screen.getByText(/You have seen \d+ of \d+ scenes/)).toBeInTheDocument();
    expect(screen.getByText(/Those days are not built yet/)).toBeInTheDocument();
    press("Play again");
    expect(screen.getByRole("heading", { name: "Who are you?" })).toBeInTheDocument();
    expect(game().seen.length).toBeGreaterThan(10);
  });

  it("explains why you have to leave when a number falls to zero", () => {
    open({ ...until(town(), (x) => x.phase === "end"), over: "o", o: 0 });
    expect(screen.getByRole("heading", { name: pack.fired.o.title })).toBeInTheDocument();
    expect(screen.getByText(/persona non grata/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Play again" })).toBeInTheDocument();
  });
});

describe("help", () => {
  it("explains the next step once, by Sola, until you say that you got it", () => {
    open(town());
    const tip = pack.tips.find((t) => t.id === "town")!.text;
    expect(screen.getByText(tip)).toBeInTheDocument();
    press("Got it");
    expect(screen.queryByText(tip)).toBeNull();
    expect(useDispatch.getState().tips).toContain("town");
  });

  it("points to the adviser's list as soon as something on it is ready", () => {
    open(rules.startDay(pack, sending(town(), { permit: "sola" })));
    expect(screen.getByText(pack.tips.find((t) => t.id === "list")!.text)).toBeInTheDocument();
  });

  it("counts a tip as read when the player goes on without “Got it”", () => {
    open(rules.startDay(pack, sending(town(), { plaque: "anselm" })));
    expect(screen.getByText(pack.tips.find((t) => t.id === "numbers")!.text)).toBeInTheDocument();
    press("Next");
    expect(useDispatch.getState().tips).toContain("numbers");
  });

  it("explains the two numbers when they are tapped", () => {
    open(town());
    press(/^Capital: 5 of 10/);
    const sheet = screen.getByRole("dialog", { name: "Capital" });
    expect(sheet).toHaveTextContent(pack.numbers.c.what);
    expect(sheet).toHaveTextContent("They read your reports. Not all of them.");
  });
});
