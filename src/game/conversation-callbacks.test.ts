import { beforeEach, describe, expect, it } from "vitest";
import { busyAfter, splitEffects, topicsFor } from "./dialogues";
import {
  campaign,
  emails,
  expiredStories,
  locationStories,
  rememberedStories,
  type StoryEvent,
} from "./rules";
import { useGame } from "./store";

const character = { title: "Mx", name: "Tester", portrait: "diplomat-1", bio: "", traits: [] };

const sources = [
  [
    "anselm",
    "ghostwriter",
    "I'll quote you at the reception. Promise.",
    "promise-anselm-quote",
    "callback-anselm-quotation",
  ],
  [
    "sola",
    "translator",
    "From now on, translations go through me, in writing.",
    "sola-translation-boundary",
    "callback-sola-translation",
  ],
  [
    "pavel",
    "stapler",
    "Pavel, the Minister lands in days.",
    "pavel-ministers-temporary",
    "callback-pavel-priorities",
  ],
  [
    "development",
    "wells",
    "Then we repair it before the visit. Quietly.",
    "elise-repair-well",
    "callback-elise-well",
  ],
  [
    "bianca",
    "convoy",
    "Keep the goat. Lose the decoys.",
    "bianca-attache-goat",
    "callback-bianca-attache",
  ],
  [
    "protocol",
    "stamps",
    "Then let's honour the coffee as tradition.",
    "protocol-coffee-tradition",
    "callback-protocol-coffee",
  ],
  [
    "press",
    "hashtag",
    "#MinisterialVibes. Go.",
    "lucien-ministerial-vibes",
    "callback-lucien-vibes",
  ],
  [
    "journalist",
    "drinks",
    "Diplomats never pay. We submit claims.",
    "ruth-expense-claim",
    "callback-ruth-claim",
  ],
] as const;

function sourceChoice(npc: string, topicId: string, label: string) {
  const topic = topicsFor(npc).find((item) => item.id === topicId)!;
  const choice = Object.values(topic.nodes)
    .flatMap((node) => node.choices)
    .find((item) => item.label === label)!;
  return { topic, choice };
}

beforeEach(() => useGame.getState().start(character));

describe("remembered conversation choices", () => {
  it("eight existing choices each open one optional location scene on a later day", () => {
    for (const [npc, topicId, label, flag, eventId] of sources) {
      const { choice } = sourceChoice(npc, topicId, label);
      expect(choice.flag).toBe(flag);
      const event = campaign().events.find((item) => item.id === eventId)!;
      expect(event.requiresFlag).toBe(flag);
      expect(event.daysAfterFlag).toBe(1);
      expect(event.location).toBeTruthy();
      expect(event.onMiss).toBeUndefined();
    }
  });

  it("records when a choice resolves and waits until the next day to offer its scene", () => {
    useGame.setState({
      day: 2,
      block: 0,
      location: "embassy",
      events: [],
      handled: Object.fromEntries(emails().map((email) => [email.id, "reply"])),
    });
    const { topic, choice } = sourceChoice(
      "anselm",
      "ghostwriter",
      "I'll quote you at the reception. Promise.",
    );
    const { meters, energy, cash } = splitEffects(choice.effects);
    expect(
      useGame.getState().queue({
        id: "conversation-anselm-ghostwriter",
        kind: "dialogue",
        timeCost: 0,
        helper: busyAfter(choice, "anselm"),
        cashCost: cash || undefined,
        source: "Conversation with Anselm",
        text: choice.result!,
        effects: meters,
        worker: "anselm",
        overload: true,
        dialogueTopic: `anselm:${topic.id}`,
        flag: choice.flag,
        trust: choice.trust,
        energy: energy || undefined,
      }),
    ).toBe(true);
    useGame.getState().advance();

    const resolved = useGame.getState();
    expect(resolved.storyFlags).toContain("promise-anselm-quote");
    expect(resolved.storyFlagDays["promise-anselm-quote"]).toBe(2);
    expect(
      locationStories(2, [], {}, campaign().events, resolved.storyFlags, resolved.storyFlagDays),
    ).not.toContainEqual(expect.objectContaining({ id: "callback-anselm-quotation" }));
    expect(
      rememberedStories(2, [], {}, resolved.storyFlags, resolved.storyFlagDays),
    ).toContainEqual(
      expect.objectContaining({
        availableDay: 3,
        ready: false,
        event: expect.objectContaining({ id: "callback-anselm-quotation" }),
      }),
    );
    expect(
      locationStories(3, [], {}, campaign().events, resolved.storyFlags, resolved.storyFlagDays),
    ).toContainEqual(expect.objectContaining({ id: "callback-anselm-quotation" }));
  });

  it("keeps an earned lead available when an old save has no flag date", () => {
    const event = campaign().events.find((item) => item.id === "callback-sola-translation")!;
    expect(locationStories(5, [], {}, [event], ["sola-translation-boundary"], {})).toEqual([event]);
  });

  it("gives a delayed scene at least one available day before it can expire", () => {
    const event: StoryEvent = {
      id: "delayed-test",
      title: "Delayed test",
      npc: "sola",
      location: "embassy",
      text: "A test follow-up.",
      minDay: 1,
      expiresDay: 2,
      requiresFlag: "test-flag",
      daysAfterFlag: 1,
      choices: [],
    };
    expect(locationStories(3, [], {}, [event], ["test-flag"], { "test-flag": 2 })).toEqual([event]);
    expect(expiredStories([event], 3, [], {}, ["test-flag"], { "test-flag": 2 })).toEqual([]);
    expect(expiredStories([event], 4, [], {}, ["test-flag"], { "test-flag": 2 })).toEqual([event]);
  });

  it("resolving Sola's follow-up teaches the fact used by the motorcade knowledge route", () => {
    const flag = "sola-translation-boundary";
    useGame.setState({
      day: 3,
      block: 0,
      location: "embassy",
      events: [],
      storyFlags: [flag],
      storyFlagDays: { [flag]: 2 },
      handled: Object.fromEntries(emails().map((email) => [email.id, "reply"])),
    });
    const event = locationStories(3, [], {}, campaign().events, [flag], { [flag]: 2 }).find(
      (item) => item.id === "callback-sola-translation",
    )!;
    const choice = event.choices.find((item) => item.id === "translate")!;
    expect(
      useGame.getState().queue({
        id: `event-${event.id}`,
        kind: "event",
        source: event.title,
        text: choice.result!,
        effects: choice.effects ?? {},
        eventId: event.id,
        eventChoice: choice.id,
        worker: event.npc,
        trust: choice.trust,
        teaches: choice.teaches,
        timeCost: 1,
        location: event.location,
        overload: true,
      }),
    ).toBe(true);
    useGame.getState().advance();
    expect(useGame.getState().knownFacts).toContain("port-control");
    expect(useGame.getState().completedEvents).toContain(event.id);
  });
});
