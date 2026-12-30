import { beforeEach, describe, expect, it } from "vitest";
import { activeChapter } from "./chapters";
import {
  answerTo,
  contacts,
  outingNow,
  placesFor,
  tableScene,
  timesFor,
  unsuitable,
  type Ask,
} from "./invites";
import { playerTime } from "./economy";
import { useGame, type GameState } from "./store";

const g = () => useGame.getState();
const EVERYBODY = activeChapter().campaign.characters.map((c) => c.id);

beforeEach(() => {
  g().start({ title: "Mx", name: "Test", portrait: "diplomat-1", bio: "", traits: [] });
  useGame.setState({ events: [], pending: [], metPeople: EVERYBODY });
});
const trust = (id: string, value: number) =>
  useGame.setState({ colleagues: { ...g().colleagues, [id]: { trust: value, fatigue: 0 } } });

/** A seed with which this guest gives this kind of answer. */
function seedFor(ask: Ask, kind: ReturnType<typeof answerTo>["kind"]): number {
  for (let seed = 1; seed < 400; seed++)
    if (answerTo({ ...g(), seed }, ask).kind === kind) return seed;
  throw new Error(`No seed gives ${kind}`);
}
const withAnswer = (ask: Ask, kind: ReturnType<typeof answerTo>["kind"]) =>
  useGame.setState({ seed: seedFor(ask, kind) });
const SOLA: Ask = { guest: "sola", venue: "local", day: 1, block: 1, by: "call" };

describe("which place suits which guest", () => {
  it("keeps the embassy kitchen for the team", () => {
    expect(unsuitable("embassy", "sola", 1)).toBeNull();
    expect(unsuitable("embassy", "protocol", 1)).toMatch(/only for the team/);
  });
  it("does not take colleagues to the most expensive place", () => {
    expect(unsuitable("bling", "anselm", 1)).toMatch(/Capital/);
    expect(unsuitable("bling", "fixer", 1)).toBeNull();
  });
  it("does not take officials to the bar", () => {
    for (const id of ["protocol", "golf", "port-officer"])
      expect(unsuitable("shady", id, 1)).toMatch(/seen/);
    expect(unsuitable("shady", "journalist", 1)).toBeNull();
  });
  it("knows when a place is closed", () => {
    expect(unsuitable("sushi", "eu", 0)).toMatch(/closed/);
    expect(unsuitable("sushi", "eu", 1)).toBeNull();
  });
  it("has a place that they do not dislike for everybody and every part of the day", () => {
    for (const person of activeChapter().campaign.characters)
      for (const block of [0, 1, 2, 3])
        expect(
          placesFor(person.id, block).filter((v) => !person.dislikes.includes(v.setting)).length,
          `${person.id} ${block}`,
        ).toBeGreaterThan(0);
  });
  it("is checked again when somebody plans the meal another way", () => {
    const ok = g().queue({
      id: "social",
      kind: "social",
      source: "Lunch",
      text: "",
      effects: {},
      worker: "protocol",
      venue: "embassy",
      timeCost: 2,
    });
    expect(ok).toBe(false);
    expect(g().planError).toMatch(/only for the team/);
  });
});

describe("whom the player can reach", () => {
  it("has the numbers of the team, and of people they have met", () => {
    useGame.setState({ metPeople: ["eu"] });
    const ids = contacts(g()).map((c) => c.id);
    expect(ids).toContain("sola");
    expect(ids).toContain("eu");
    expect(ids).not.toContain("protocol");
    expect(g().invite({ ...SOLA, guest: "protocol", venue: "classic" })).toBe(false);
  });
});

describe("when", () => {
  it("offers what is left of today, and tomorrow", () => {
    useGame.setState({ block: 2 });
    const times = timesFor(g(), "sola", "call");
    expect(times.map((t) => `${t.day}:${t.block}`)).toEqual([
      "1:2",
      "1:3",
      "2:0",
      "2:1",
      "2:2",
      "2:3",
    ]);
    expect(times.every((t) => !t.problem)).toBe(true);
  });
  it("cannot text for a meal that is now", () => {
    expect(timesFor(g(), "sola", "text")[0]?.problem).toMatch(/Call/);
    expect(g().invite({ ...SOLA, by: "text", block: 0 })).toBe(false);
  });
  it("ends with the posting", () => {
    useGame.setState({ day: 15, block: 3 });
    expect(timesFor(g(), "sola", "call")).toHaveLength(1);
  });
  it("takes one guest for one meal, and nobody twice on one day", () => {
    withAnswer(SOLA, "yes");
    g().invite(SOLA);
    expect(timesFor(g(), "ines", "call").find((t) => t.block === 1)?.problem).toMatch(/Sola/);
    expect(timesFor(g(), "sola", "call").find((t) => t.block === 3)?.problem).toMatch(/already/);
  });
});

describe("a call", () => {
  it("is answered at once and costs nothing", () => {
    withAnswer(SOLA, "yes");
    expect(g().invite(SOLA)).toBe(true);
    expect(g().outings).toHaveLength(1);
    expect(g().outings[0]).toMatchObject({ guest: "sola", state: "agreed", day: 1, block: 1 });
    expect(g().outings[0]?.reply).toBe(activeChapter().invites?.people["sola"]?.yes);
    expect(g().pending).toEqual([]);
  });
  it("suggests another time, which the player can take", () => {
    withAnswer(SOLA, "time");
    g().invite(SOLA);
    const offer = g().outings[0]!;
    expect(offer.state).toBe("offer");
    expect(offer.block === 1 && offer.day === 1).toBe(false);
    expect(offer.reply).not.toContain("{when}");
    expect(g().acceptOffer(offer.id)).toBe(true);
    expect(g().outings[0]).toMatchObject({ state: "agreed", day: offer.day, block: offer.block });
  });
  it("suggests a place that they like better", () => {
    const ask = { ...SOLA, guest: "protocol", venue: "local" };
    useGame.setState({
      ...g(),
    });
    // Pavel does not like sushi.
    const pavel: Ask = { guest: "pavel", venue: "sushi", day: 1, block: 1, by: "call" };
    withAnswer(pavel, "place");
    g().invite(pavel);
    expect(g().outings[0]).toMatchObject({ state: "offer", venue: "classic" });
    expect(g().outings[0]?.reply).toContain("Chez Marcel");
    expect(answerTo({ ...g(), seed: seedFor(ask, "yes") }, ask).kind).toBe("yes");
  });
  it("needs more trust for a dinner than for a coffee", () => {
    trust("eu", 36);
    const dinner: Ask = { guest: "eu", venue: "classic", day: 1, block: 3, by: "call" };
    const coffee: Ask = { ...dinner, block: 2 };
    withAnswer(dinner, "no");
    g().invite(dinner);
    expect(g().outings[0]?.state).toBe("no");
    expect(seedFor(coffee, "yes")).toBeGreaterThan(0);
  });
  it("is not answered by everybody every time", () => {
    withAnswer(SOLA, "silent");
    g().invite(SOLA);
    expect(g().outings[0]).toMatchObject({ state: "silent" });
    // A text gets through.
    expect(timesFor(g(), "sola", "text").find((t) => t.block === 1)?.problem).toBeUndefined();
  });
});

describe("a text", () => {
  it("is answered when the next part of the day begins", () => {
    const ask: Ask = { ...SOLA, by: "text", block: 1 };
    withAnswer(ask, "yes");
    g().invite(ask);
    expect(g().outings[0]).toMatchObject({ state: "asked", reply: "" });
    g().advance();
    expect(g().block).toBe(1);
    expect(g().outings[0]).toMatchObject({ state: "agreed", news: true });
    expect(outingNow(g())?.guest).toBe("sola");
    g().readReplies("sola");
    expect(g().outings[0]?.news).toBe(false);
  });
});

/** The player has an appointment for lunch, and it is midday. */
function atLunch(guest = "sola", venue = "local", more: Partial<GameState> = {}) {
  useGame.setState({
    block: 1,
    minute: 720,
    outings: [
      { id: 1, guest, venue, day: 1, block: 1, by: "call", state: "agreed", reply: "Yes." },
    ],
    ...more,
  });
}

describe("the meal", () => {
  it("takes the way there and the meal, and happens once", () => {
    atLunch();
    const before = g().colleagues["sola"]!.trust;
    const scene = tableScene(g(), "sola", "local", 1)!;
    expect(scene.text).toContain("drawer");
    expect(g().goOut(1, "keep", false)).toBe(true);
    const meal = g().pending[0]!;
    expect(playerTime(meal)).toBe(2);
    expect(meal.cashCost).toBe(80);
    expect(g().outings[0]?.state).toBe("done");
    // It has happened: it cannot be taken back, and nobody eats twice.
    g().removeDecision(meal.id);
    expect(g().pending).toHaveLength(1);
    expect(g().planError).toMatch(/already happened/);
    expect(g().goOut(1, "keep", false)).toBe(false);
    g().advance();
    expect(g().colleagues["sola"]!.trust).toBeGreaterThan(before);
    expect(g().report.some((r) => r.text.includes("dessert for both of you"))).toBe(true);
    expect(g().outings[0]?.state).toBe("done");
  });
  it("is remembered at the next one", () => {
    atLunch();
    g().goOut(1, "keep", false);
    g().advance();
    const again = tableScene(g(), "sola", "local", 3)!;
    expect(again.text).toContain("You did not ask about the drawer");
    expect(again.choices.map((c) => c.id)).toEqual(["them", "work", "quiet"]);
    useGame.setState({
      block: 1,
      day: 2,
      pending: [],
      outings: [
        {
          id: 2,
          guest: "sola",
          venue: "local",
          day: 2,
          block: 1,
          by: "call",
          state: "agreed",
          reply: "",
        },
      ],
    });
    expect(g().goOut(2, "them", false)).toBe(true);
    g().advance();
    expect(tableScene(g(), "sola", "local", 1)!.text).toContain("Sola");
    expect(tableScene(g(), "sola", "local", 1)!.text).not.toContain("drawer");
  });
  it("in the kitchen needs the player at the embassy, and no taxi", () => {
    atLunch("sola", "embassy", { location: "ministry" });
    expect(g().goOut(1, "them", false)).toBe(false);
    expect(g().planError).toMatch(/embassy/);
    useGame.setState({ location: "embassy" });
    expect(g().goOut(1, "them", false)).toBe(true);
    expect(playerTime(g().pending[0]!)).toBe(1);
  });
  it("has the written scenes of Ketu, Pavel and Ruth", () => {
    atLunch("ketu");
    expect(tableScene(g(), "ketu", "local", 1)?.title).toBe("Soup with conditions");
    expect(g().goOut(1, "aliases", false)).toBe(true);
    expect(g().pending[0]?.flag).toBe("outing-ketu-alias");
  });
  it("is not possible while the guest is out on a job, or without points", () => {
    atLunch();
    useGame.setState({
      pending: [
        {
          id: "own",
          kind: "work",
          source: "Something",
          text: "",
          effects: {},
          timeCost: 3,
        },
      ],
    });
    expect(g().goOut(1, "keep", false)).toBe(false);
    expect(g().outings[0]?.state).toBe("agreed");
  });
  it("cannot be repeated the next day by one tap", () => {
    atLunch();
    g().goOut(1, "keep", false);
    const plan = g().pending;
    useGame.setState({ day: 2, block: 1, pending: [], yesterday: { 1: plan } });
    g().repeatYesterday();
    expect(g().pending).toEqual([]);
  });
});

describe("not going", () => {
  it("costs trust, and they write about it", () => {
    atLunch();
    const before = g().colleagues["sola"]!.trust;
    g().advance();
    expect(g().colleagues["sola"]!.trust).toBe(before - 6);
    expect(g().outings[0]).toMatchObject({ state: "missed", news: true });
    expect(g().outings[0]?.reply).toBe(activeChapter().invites?.people["sola"]?.missed);
    expect(g().report.some((r) => /did not come/.test(r.text))).toBe(true);
  });
  it("costs less when the player calls it off", () => {
    atLunch("sola", "local", { block: 0 });
    const before = g().colleagues["sola"]!.trust;
    g().cancelOuting(1);
    expect(g().outings[0]?.state).toBe("off");
    expect(g().colleagues["sola"]!.trust).toBe(before - 1);
  });
  it("lets a suggestion lapse without harm", () => {
    atLunch();
    useGame.setState({ outings: [{ ...g().outings[0]!, state: "offer" }] });
    const before = g().colleagues["sola"]!.trust;
    g().advance();
    expect(g().outings[0]?.state).toBe("off");
    expect(g().colleagues["sola"]!.trust).toBe(before);
  });
});
