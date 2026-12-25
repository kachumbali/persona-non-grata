import { beforeEach, describe, expect, it } from "vitest";
import { dpLeft } from "./next-actions";
import { useGame } from "./store";
import { jobs, teamPack } from "./team";
import type { Character } from "./store";

const character: Character = {
  title: "Dr",
  name: "Test",
  portrait: "diplomat-1",
  bio: "",
  traits: [],
};
const g = () => useGame.getState();
const pack = teamPack();
const job = (id: string) => jobs(pack, g().team!).find((j) => j.id === id)!;
const playScenes = () => {
  for (let i = 0; g().team?.play.now && i < 60; i++) {
    const { waiting } = g().team!.play.now!;
    if (waiting) g().answerScene(waiting[0]!.index);
    else g().closeScene();
  }
};

beforeEach(() => {
  g().start(character);
  g().arrive([]);
});

describe("arriving", () => {
  it("chooses a secretary and opens the first day with four jobs", () => {
    expect(["clara", "theo"]).toContain(g().secretary);
    expect(g().arrived).toBe(true);
    expect(g().team!.play.jobs).toHaveLength(4);
    expect(g().texts[0]!.text).toContain("The visit is a secret");
  });

  it("keeps what was decided on the plane", () => {
    g().start(character);
    const { meters, economy, colleagues, energy } = g();
    g().arrive([
      { funds: 600 },
      { trust: { protocol: 8 } },
      { confidence: 4, goodwill: -2, energy: -10 },
    ]);
    expect(g().economy.funds).toBe(economy.funds + 600);
    expect(g().colleagues["protocol"]!.trust).toBe(colleagues["protocol"]!.trust + 8);
    expect(g().meters.confidence).toBe(meters.confidence + 4);
    expect(g().meters.goodwill).toBe(meters.goodwill - 2);
    expect(g().energy).toBe(energy - 10);
  });

  it("happens once", () => {
    const { team } = g();
    g().arrive([{ funds: 600 }]);
    expect(g().team).toBe(team);
  });
});

describe("sending the team", () => {
  it("takes the colleague's time, not the player's", () => {
    const before = dpLeft(g());
    expect(g().sendTeam("permit", "sola")).toBe(true);
    expect(job("permit").who).toBe("sola");
    expect(dpLeft(g())).toBe(before);
    expect(
      g()
        .pending.filter((p) => p.job)
        .map((p) => p.worker),
    ).toEqual(["sola"]);
    g().sendTeam("permit", "anselm");
    expect(
      g()
        .pending.filter((p) => p.job)
        .map((p) => p.worker),
    ).toEqual(["anselm"]);
    g().sendTeam("permit", null);
    expect(g().pending).toEqual([]);
  });

  it("is taken back when it is crossed out in the diary", () => {
    g().sendTeam("permit", "sola");
    g().removeDecision("job-permit");
    expect(job("permit").who).toBeNull();
    expect(g().pending).toEqual([]);
  });

  it("does not send somebody who already has other work", () => {
    useGame.setState({
      pending: [
        {
          id: "work-sola",
          kind: "work",
          worker: "sola",
          source: "Other work",
          text: "",
          effects: {},
          overload: true,
        },
      ],
    });
    expect(g().sendTeam("permit", "sola")).toBe(false);
    expect(job("permit").who).toBeNull();
    expect(g().planError).toContain("Sola");
  });

  it("ends in a scene that moves the meters by three for one", () => {
    g().sendTeam("permit", "sola");
    g().advance();
    const now = g().team!.play.now!;
    expect(now.title).toBe("Get the landing permit");
    const { before, after, source } = g().goodwillHistory.at(-1)!;
    expect(source).toBe(now.title);
    expect(after.confidence).toBe(before.confidence + 3 * now.c);
    expect(after.goodwill).toBe(before.goodwill + 3 * now.o);
    expect(g().meters).toMatchObject(after);
    expect(g().log.some((l) => l.text.startsWith("Get the landing permit"))).toBe(true);
    // The part of the day does not go on while the scene is open.
    g().advance();
    expect(g().block).toBe(1);
    playScenes();
    expect(g().team!.play.now).toBeNull();
    g().advance();
    expect(g().block).toBe(2);
  });
});

describe("doing it yourself", () => {
  it("costs action points, and cannot be crossed out again", () => {
    const before = dpLeft(g());
    expect(g().doTeamJob("story", false)).toBe(true);
    expect(dpLeft(g())).toBe(before - 2);
    expect(g().team!.play.now!.waiting).toBeDefined();
    playScenes();
    const [mine] = g().pending;
    g().removeDecision(mine!.id);
    expect(g().pending).toEqual([mine]);
    // Too little left for the drive to the harbour and back.
    expect(g().doTeamJob("diesel", true)).toBe(false);
    expect(g().planError).toContain("DP");
  });

  it("a visit costs one, and people who like it trust you more", () => {
    const before = dpLeft(g());
    const trust = g().colleagues["protocol"]!.trust;
    expect(g().visitPerson("protocol")).toBe(true);
    expect(dpLeft(g())).toBe(before - 1);
    playScenes();
    const { likes } = g().team!.play.memories[0]!;
    expect(g().colleagues["protocol"]!.trust).toBe(trust + 4 * (likes ?? 0));
  });

  it("answering a fax costs one, reading it nothing", () => {
    const before = dpLeft(g());
    g().openTeamFax(0);
    g().closeScene();
    g().openTeamFax(1);
    expect(dpLeft(g())).toBe(before);
    g().answerScene(1);
    expect(dpLeft(g())).toBe(before - 1);
    expect(g().meters.confidence).toBe(58);
  });

  it("does not answer without the time for it", () => {
    g().doTeamJob("story", false);
    playScenes();
    g().doTeamJob("diesel", false);
    playScenes();
    g().openTeamFax(1);
    g().answerScene(1);
    expect(g().team!.play.now!.waiting).toBeDefined();
    expect(g().planError).toContain("DP");
  });
});

describe("the cable", () => {
  const evening = () => {
    for (let i = 0; i < 3; i++) {
      g().advance();
      playScenes();
    }
  };
  it("is written once a day, from the afternoon on, and is found out", () => {
    expect(g().writeCable("quiet", "shine")).toBe(false);
    evening();
    expect(g().block).toBe(3);
    const before = g().meters.confidence;
    const bad = g().team!.play.log.findIndex((entry) => entry.who === null);
    expect(g().writeCable(`1/${bad}`, "shine")).toBe(true);
    expect(g().meters.confidence).toBe(before + 3);
    expect(g().writeCable(`1/${bad}`, "plain")).toBe(false);
    for (let i = 0; i < 5; i++) {
      g().advance();
      playScenes();
    }
    expect(g().day).toBe(3);
    expect(g().texts.some((t) => t.text.includes("Capital has found out"))).toBe(true);
  });
});

describe("the whole posting", () => {
  it("runs to its end with the team in it", () => {
    for (let i = 0; i < 80 && !g().ending; i++) {
      if (!g().team!.play.now) {
        const open = jobs(pack, g().team!).filter((j) => j.state === "open" && !j.who);
        for (const j of open) {
          const best = j.people.find((p) => p.fit === "good" && !p.at) ?? j.people[0]!;
          g().sendTeam(j.id, best.id);
        }
      }
      g().advance();
      playScenes();
    }
    expect(g().ending).not.toBeNull();
  });
});
