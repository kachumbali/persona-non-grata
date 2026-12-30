import { beforeEach, describe, expect, it } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { GameScreen } from "../GameScreen";
import { Prologue } from "../Prologue";
import { activeChapter } from "../../chapters";
import { useGame } from "../../store";

const g = () => useGame.getState();
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getAllByRole("button", { name })[0]!);
const start = () => {
  g().start({ title: "Dr", name: "T", portrait: "diplomat-1", bio: "", traits: [] });
};
const secretary = () => screen.getByRole("complementary", { name: /^A word from (Clara|Theo)/ });

beforeEach(() => {
  localStorage.clear();
  start();
});

describe("the flight", () => {
  it("tells the story and brings what was decided to the embassy", () => {
    render(<Prologue />);
    const trust = g().colleagues["protocol"]?.trust ?? 50;
    for (let i = 0; i < 60 && !g().arrived; i++) {
      const people = screen.queryByRole("button", { name: "Save the page about the people" });
      const answer = people ?? document.querySelector<HTMLElement>(".dp-answer");
      const next = document.querySelector<HTMLElement>(".team-next");
      fireEvent.click(next ?? answer!);
    }
    expect(g().arrived).toBe(true);
    expect(g().colleagues["protocol"]!.trust).toBeGreaterThan(trust);
    expect(g().team!.play.jobs.length).toBeGreaterThan(0);
  });

  it("can be skipped", () => {
    render(<Prologue />);
    click("Skip the flight");
    expect(g().arrived).toBe(true);
  });
});

describe("a day at the embassy", () => {
  beforeEach(() => {
    g().arrive([]);
    g().dismissChecklist();
    render(<GameScreen />);
  });
  const meet = () => {
    click("Start the morning meeting");
    click("Show me the first job");
  };

  it("starts with the meeting: who goes where, and nothing is lost by deciding later", () => {
    expect(secretary()).toHaveTextContent("4 jobs");
    meet();
    const people = screen.getByRole("list", { name: "Who goes?" });
    fireEvent.click(within(people).getAllByRole("button")[0]!);
    expect(Object.keys(g().team!.play.sent)).toHaveLength(1);
    for (let i = 0; i < 6 && !screen.queryByRole("button", { name: "End the meeting" }); i++)
      click(/^(Next|Decide later)$/);
    expect(screen.getByRole("list", { name: "Today’s jobs" }).children).toHaveLength(4);
    click("End the meeting");
    expect(g().team!.met).toBe(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("sends somebody later from the computer", () => {
    act(() => g().holdMeeting());
    click("Use your PC");
    click("Team jobs");
    click("Open: Get the landing permit");
    const people = screen.getByRole("list", { name: "Who goes?" });
    fireEvent.click(within(people).getByRole("button", { name: /Sola/ }));
    expect(g().team!.play.sent["permit"]).toBe("sola");
    click("Done");
    expect(screen.getByRole("list", { name: "Team jobs" })).toHaveTextContent("Sola is on the way");
  });

  it("shows on the map where a job waits, and what a trip there costs", () => {
    click("Leave to the town map");
    click(/^Job: Get the landing permit, Foreign Ministry/);
    click(/^Go to .* yourself · 1 DP$/);
    click(/^Travel · 1 DP/);
    expect(g().location).toBe("ministry");
    click(/^Enter/);
    click(/^Job: Get the landing permit/);
    click(/^Do it yourself · 2 DP$/);
    const scene = screen.getByRole("dialog", { name: "Get the landing permit" });
    expect(scene).toBeVisible();
    expect(screen.getByLabelText("Resources")).toHaveAttribute("inert");
  });

  it("takes whoever is on a job elsewhere out of the room", () => {
    expect(screen.getByRole("button", { name: /^Talk to Sola/ })).toBeVisible();
    act(() => {
      g().sendTeam("permit", "sola");
    });
    expect(screen.queryByRole("button", { name: /^Talk to Sola/ })).toBeNull();
    act(() => g().selectNpc("sola"));
    expect(g().selectedNpc).toBeNull();
  });

  it("asks before the end of the morning when a job would be lost", () => {
    click(/^End morning/);
    expect(screen.getByRole("list", { name: "Jobs nobody goes to" })).toHaveTextContent(
      "Get the landing permit",
    );
    click("Go back");
    expect(g().block).toBe(0);
  });

  it("reads a secret fax only after the key was turned", async () => {
    act(() => g().holdMeeting());
    click("Read the secure fax");
    click(/\(secret\)/);
    expect(screen.getByRole("article")).toHaveTextContent("This fax is in code.");
    click("Turn the key");
    await waitFor(
      () => expect(screen.getByRole("article")).not.toHaveTextContent("This fax is in code."),
      { timeout: 3000 },
    );
  });

  it("keeps the secretary’s texts on the phone and marks them as read", () => {
    expect(g().texts.length - g().textsRead).toBeGreaterThan(0);
    click(/^BlockBerry phone · \d new text/);
    click(/^Contacts/);
    fireEvent.click(document.querySelector(".contact-secretary")!);
    expect(screen.getByRole("region", { name: /^Texts from/ })).toHaveTextContent("fax machine");
    expect(g().textsRead).toBe(g().texts.length);
  });

  it("offers a real talk to somebody who remembers", () => {
    act(() => {
      g().move("ministry");
      g().selectNpc("protocol");
    });
    click(/Sit down for a real talk/);
    expect(g().team!.visited).toEqual(["ndao"]);
    expect(document.querySelector(".team-scene")).not.toBeNull();
  });

  it("writes to Capital once a day", () => {
    act(() => {
      g().holdMeeting();
      while (g().block < 2) {
        g().advance();
        while (g().team!.play.now) {
          const { waiting } = g().team!.play.now!;
          if (waiting) g().answerScene(waiting[0]!.index);
          else g().closeScene();
        }
      }
    });
    const before = g().meters.confidence;
    click(/^Use your PC/);
    click("Cable");
    click(/^Send this one · 1 DP/);
    expect(g().cables).toHaveLength(1);
    expect(g().meters.confidence).toBeGreaterThan(before);
    expect(screen.queryByRole("button", { name: /^Send this one/ })).toBeNull();
  });
});

it("has a word of the secretary for every screen", () => {
  const { secretary: data } = activeChapter();
  for (const { id } of activeChapter().campaign.locations)
    expect(Object.keys(data!.notes), id).toContain(id);
});
