import { describe, expect, it } from "vitest";
import { portHesperia2006 } from "./chapters";
import type { ChapterPack } from "./chapters";
import portraits from "./data/portraits.json";
import traits from "./data/traits.json";
import npcTraits from "./data/npc-traits.json";
import {
  CODE_SET_FLAGS,
  TEXT_LIMITS,
  chapterReport,
  checkChapter,
  type Finding,
} from "./content-check";

const globals = { traits, portraits };
const fresh = (): ChapterPack => structuredClone(portHesperia2006);
const check = (pack: ChapterPack) => checkChapter(pack, globals);
const has = (findings: Finding[], level: Finding["level"], file: string, path: string) =>
  findings.filter((f) => f.level === level && f.file === file && f.path === path);
const firstTopic = (pack: ChapterPack) => Object.values(pack.dialogues)[0]![0]!;

describe("content checker on the real chapter", () => {
  it("finds no errors in Port Hesperia", () => {
    const errors = check(fresh()).filter((f) => f.level === "error");
    expect(errors).toEqual([]);
  });
  it("reports counts", () => {
    const report = chapterReport(fresh());
    expect(report.characters).toBeGreaterThan(0);
    expect(report.hospitalityScenes).toBe(portHesperia2006.hospitality.length);
    expect(report.hospitalityChoices).toBeGreaterThan(0);
    expect(report.storyEvents).toBe(portHesperia2006.campaign.events.length);
    expect(Object.keys(report.taggedByTrait).length).toBeGreaterThan(0);
  });
  it("exports the limits and the code-set flags", () => {
    expect(TEXT_LIMITS.choiceResult).toBe(30);
    expect(CODE_SET_FLAGS.prefixes).toContain("trait:");
  });
});

describe("content checker catches mistakes", () => {
  it("rejects a conversation that waits for something that never happens", () => {
    const pack = fresh();
    const npc = Object.keys(pack.dialogues)[0]!;
    firstTopic(pack).when = { after: ["no-such-event", `dialogue:${npc}:no-such-topic`] };
    const errors = check(pack).filter((f) => f.level === "error" && f.path.includes("when"));
    expect(errors).toHaveLength(2);
    expect(errors.some((f) => f.message.includes('"no-such-event"'))).toBe(true);
  });
  it("rejects a conversation that opens after the posting has ended", () => {
    const pack = fresh();
    firstTopic(pack).when = { after: ["day:99"] };
    expect(check(pack).some((f) => f.level === "error" && f.path.includes("when"))).toBe(true);
  });
  it("rejects unknown personnel counters and incomplete debriefs", () => {
    const pack = fresh();
    pack.campaign.events[0]!.choices[0]!.counts = ["misspelt-counter"];
    pack.manifest.debrief!.variants["png"] = [];
    pack.manifest.debrief!.board["nobody"] = { good: "Good.", mixed: "Mixed.", bad: "Bad." };
    const errors = check(pack).filter((f) => f.level === "error");
    expect(errors.some((f) => f.message.includes("misspelt-counter"))).toBe(true);
    expect(errors.some((f) => f.message.includes("eight variants"))).toBe(true);
    expect(errors.some((f) => f.message.includes("nobody"))).toBe(true);
  });
  it("requires a debrief for the chapter", () => {
    const pack = fresh();
    delete pack.manifest.debrief;
    expect(check(pack).some((f) => f.level === "error" && f.path === "debrief")).toBe(true);
  });
  it("rejects unknown NPC traits, duplicate pairs, and unreachable gossip", () => {
    const pack = fresh();
    pack.campaign.characters[0]!.traits = ["not-a-trait", "process"];
    pack.manifest.startRelationships.push({ ...pack.manifest.startRelationships[0]! });
    pack.campaign.gossip![0]!.subject = "nobody";
    pack.campaign.gossip!.find((item) => item.id === "office-cupboard")!.knowers = ["golf"];
    const errors = check(pack).filter((f) => f.level === "error");
    expect(errors.some((f) => f.message.includes("not-a-trait"))).toBe(true);
    expect(errors.some((f) => f.message.includes("Duplicate or self relationship"))).toBe(true);
    expect(errors.some((f) => f.message.includes("nobody"))).toBe(true);
    expect(errors.some((f) => f.message.includes("Overheard gossip"))).toBe(true);
  });
  it("rejects unknown hooks and missing NPC trait references", () => {
    const bad = structuredClone(npcTraits) as Array<Record<string, unknown>>;
    bad[0]!["clashesWith"] = "missing-trait";
    const errors = checkChapter(fresh(), { ...globals, npcTraits: bad }).filter(
      (f) => f.level === "error",
    );
    expect(
      errors.some((f) => f.file === "npc-traits.json" && f.message.includes("missing-trait")),
    ).toBe(true);
    bad[1]!["typoHook"] = true;
    expect(
      checkChapter(fresh(), { ...globals, npcTraits: bad }).some(
        (f) => f.file === "npc-traits.json" && f.message.includes("typoHook"),
      ),
    ).toBe(true);
  });
  it("rejects invalid démarche recipients, dates and missing guaranteed routes", () => {
    const pack = fresh();
    const d = pack.demarches.instructions[0]!;
    d.recipient = "nobody";
    d.deadlineDay = 1;
    d.routes = d.routes.filter((route) => route.kind !== "note");
    const errors = check(pack).filter(
      (finding) => finding.level === "error" && finding.file === "demarches.json",
    );
    expect(errors.some((finding) => finding.message.includes("nobody"))).toBe(true);
    expect(errors.some((finding) => finding.message.includes("Deadline precedes"))).toBe(true);
    expect(errors.some((finding) => finding.message.includes("note verbale"))).toBe(true);
  });
  it("rejects dangling supersessions and unrecognised colleague IDs", () => {
    const pack = fresh();
    pack.demarches.instructions[0]!.supersededBy = { day: 3, block: 1, demarcheId: "not-real" };
    pack.demarches.colleagueLines["not-real"] = "A line.";
    const errors = check(pack).filter(
      (finding) => finding.level === "error" && finding.file === "demarches.json",
    );
    expect(errors.some((finding) => finding.path.endsWith("supersededBy"))).toBe(true);
    expect(errors.some((finding) => finding.path === "colleagueLines")).toBe(true);
  });
  it("rejects an untaught route fact and an owed favour without a call-in", () => {
    const pack = fresh();
    const route = pack.manifest.missionSteps["programme"]!.find(
      (step) => step.id === "host-agreement",
    )!.routes!.find((item) => item.kind === "knowledge")!;
    route.requires = { fact: "never-taught" };
    route.consequences = { oweFavour: "anselm" };
    const errors = check(pack).filter((finding) => finding.level === "error");
    expect(errors.some((finding) => finding.message.includes("never taught"))).toBe(true);
    expect(errors.some((finding) => finding.message.includes("No call-in event"))).toBe(true);
  });
  it("rejects a favour granted by an unknown character", () => {
    const pack = fresh();
    pack.campaign.events[0]!.choices[0]!.favour = { character: "nobody", delta: 1 };
    expect(
      has(check(pack), "error", "campaign.json", "events[0].choices[0].favour.character"),
    ).toHaveLength(1);
  });
  it("requires an unconditional official route and unique route ids", () => {
    const pack = fresh();
    const step = pack.manifest.missionSteps["clearance"]![0]!;
    step.gatekeeper = "protocol";
    step.routes = [
      {
        id: "same",
        label: "Official",
        kind: "official",
        dp: 1,
        cash: 100,
        days: 3,
        quality: "good",
        result: "Filed.",
      },
      {
        id: "same",
        label: "Favour",
        kind: "favour",
        dp: 1,
        cash: 0,
        days: 0,
        quality: "good",
        result: "Filed.",
      },
    ];
    const errors = check(pack).filter((finding) => finding.level === "error");
    expect(errors.some((finding) => finding.message.includes("cost only time"))).toBe(true);
    expect(errors.some((finding) => finding.message.includes("Duplicate route id"))).toBe(true);
  });
  it("unknown character id", () => {
    const pack = fresh();
    pack.campaign.events[0]!.npc = "nobody";
    expect(has(check(pack), "error", "campaign.json", "events[0].npc")).toHaveLength(1);
  });
  it("unknown portrait id", () => {
    const pack = fresh();
    pack.campaign.characters[0]!.portrait = "npc-ghost";
    expect(has(check(pack), "error", "campaign.json", "characters[0].portrait")).toHaveLength(1);
  });
  it("portrait of the wrong gender", () => {
    const pack = fresh();
    const other = portraits.find((p) => p.gender !== pack.campaign.characters[0]!.gender)!;
    pack.campaign.characters[0]!.portrait = other.id;
    expect(has(check(pack), "error", "campaign.json", "characters[0].portrait")).toHaveLength(1);
  });
  it("misspelled field", () => {
    const pack = fresh();
    Object.assign(pack.campaign.events[0]!.choices[0]!, { requiresTriat: "liver" });
    const found = has(check(pack), "error", "campaign.json", "events[0].choices[0].requiresTriat");
    expect(found).toHaveLength(1);
    expect(found[0]!.message).toContain("requiresTriat");
  });
  it("unknown trait id", () => {
    const pack = fresh();
    pack.campaign.events[0]!.choices[0]!.requiresTrait = "no-such-trait";
    expect(
      has(check(pack), "error", "campaign.json", "events[0].choices[0].requiresTrait"),
    ).toHaveLength(1);
  });
  it("a delayed follow-up needs a flag and a location", () => {
    const pack = fresh();
    pack.campaign.events[0]!.daysAfterFlag = 1;
    expect(has(check(pack), "error", "campaign.json", "events[0].daysAfterFlag")).toHaveLength(1);
  });
  it("flag that is read but never set", () => {
    const pack = fresh();
    pack.campaign.events[0]!.requiresFlag = "never-set-anywhere";
    expect(has(check(pack), "error", "campaign.json", "events[0].requiresFlag")).toHaveLength(1);
  });
  it("flag read by a clipping but never set", () => {
    const pack = fresh();
    pack.press.clippings[0]!.trigger = { flag: "never-set-anywhere" };
    expect(has(check(pack), "error", "press.json", "clippings[0].trigger.flag")).toHaveLength(1);
  });
  it("accepts flags the code sets and warns about flags nobody reads", () => {
    const pack = fresh();
    pack.campaign.events[0]!.requiresFlag = "dialogue:anything";
    pack.campaign.events[0]!.choices[0]!.flag = "orphan-flag";
    const findings = check(pack);
    expect(has(findings, "error", "campaign.json", "events[0].requiresFlag")).toHaveLength(0);
    expect(has(findings, "warning", "campaign.json", "events[0].choices[0].flag")).toHaveLength(1);
  });
  it("scene where every choice is gated", () => {
    const pack = fresh();
    for (const c of pack.campaign.events[0]!.choices) c.requiresTrait = "liver";
    expect(has(check(pack), "error", "campaign.json", "events[0].choices")).toHaveLength(1);
  });
  it("dialogue node where every choice is gated", () => {
    const pack = fresh();
    const topic = firstTopic(pack);
    for (const c of topic.nodes[topic.start]!.choices) c.requiresStat = { stat: "charm", min: 4 };
    const npc = Object.keys(pack.dialogues)[0]!;
    const path = `${npc}[0].nodes.${topic.start}.choices`;
    expect(has(check(pack), "error", "dialogues.json", path)).toHaveLength(1);
  });
  it("missing result text", () => {
    const pack = fresh();
    delete pack.campaign.events[0]!.choices[0]!.result;
    expect(has(check(pack), "error", "campaign.json", "events[0].choices[0].result")).toHaveLength(
      1,
    );
  });
  it("missing email result text", () => {
    const pack = fresh();
    pack.emails[0]!.ignore.text = "";
    expect(has(check(pack), "error", "emails.json", "[0].ignore.text")).toHaveLength(1);
  });
  it("day outside the chapter", () => {
    const pack = fresh();
    pack.campaign.events[0]!.minDay = pack.manifest.days + 1;
    pack.emails[0]!.day = 0;
    pack.invitations[0]!.day = 99;
    pack.press.clippings[0]!.minDay = 40;
    const findings = check(pack);
    expect(has(findings, "error", "campaign.json", "events[0].minDay")).toHaveLength(1);
    expect(has(findings, "error", "emails.json", "[0].day")).toHaveLength(1);
    expect(has(findings, "error", "invitations.json", "[0].day")).toHaveLength(1);
    expect(has(findings, "error", "press.json", "clippings[0].minDay")).toHaveLength(1);
  });
  it("expiry before start", () => {
    const pack = fresh();
    pack.campaign.events[0]!.minDay = 5;
    pack.campaign.events[0]!.expiresDay = 3;
    expect(has(check(pack), "error", "campaign.json", "events[0].expiresDay")).toHaveLength(1);
  });
  it("dangling dialogue next and missing start", () => {
    const pack = fresh();
    const topic = firstTopic(pack);
    const npc = Object.keys(pack.dialogues)[0]!;
    topic.nodes[topic.start]!.choices[0]!.next = "nowhere";
    const findings = check(pack);
    expect(
      has(findings, "error", "dialogues.json", `${npc}[0].nodes.${topic.start}.choices[0].next`),
    ).toHaveLength(1);
    topic.start = "nowhere";
    expect(has(check(pack), "error", "dialogues.json", `${npc}[0].start`)).toHaveLength(1);
  });
  it("unreachable dialogue node is a warning", () => {
    const pack = fresh();
    const topic = firstTopic(pack);
    const npc = Object.keys(pack.dialogues)[0]!;
    topic.nodes["orphan"] = { text: "Nobody asks.", choices: [{ label: "Fine", result: "Fine." }] };
    expect(has(check(pack), "warning", "dialogues.json", `${npc}[0].nodes.orphan`)).toHaveLength(1);
  });
  it("duplicate ids", () => {
    const pack = fresh();
    pack.campaign.characters[1]!.id = pack.campaign.characters[0]!.id;
    pack.campaign.events[1]!.id = pack.campaign.events[0]!.id;
    const findings = check(pack);
    expect(has(findings, "error", "campaign.json", "characters[1].id")).toHaveLength(1);
    expect(has(findings, "error", "campaign.json", "events[1].id")).toHaveLength(1);
  });
  it("unknown event, location, outlet, task and room ids", () => {
    const pack = fresh();
    pack.campaign.events[0]!.location = "moon";
    pack.press.clippings[0]!.outlet = "gazette";
    pack.press.clippings[1]!.trigger = { outcome: { eventId: "no-event" } };
    pack.emails[0]!.options.reply!.confirmsStep = "no-task.nothing";
    pack.manifest.startRoom = "no-room";
    const findings = check(pack);
    expect(has(findings, "error", "campaign.json", "events[0].location")).toHaveLength(1);
    expect(has(findings, "error", "press.json", "clippings[0].outlet")).toHaveLength(1);
    expect(
      has(findings, "error", "press.json", "clippings[1].trigger.outcome.eventId"),
    ).toHaveLength(1);
    expect(has(findings, "error", "emails.json", "[0].options.reply.confirmsStep")).toHaveLength(1);
    expect(has(findings, "error", "chapter.json", "startRoom")).toHaveLength(1);
  });
  it("text over the limit is a warning", () => {
    const pack = fresh();
    pack.campaign.events[0]!.choices[0]!.label = Array(TEXT_LIMITS.choiceLabel + 1)
      .fill("word")
      .join(" ");
    expect(has(check(pack), "warning", "campaign.json", "events[0].choices[0].label")).toHaveLength(
      1,
    );
  });
});

describe("content checker on mission steps and setbacks", () => {
  const errorsAt = (pack: ChapterPack, path: string) =>
    check(pack).filter((f) => f.level === "error" && f.file === "chapter.json" && f.path === path);
  it("a task without steps", () => {
    const pack = fresh();
    pack.manifest.missionSteps["lounge"] = [];
    expect(errorsAt(pack, "missionSteps.lounge")).toHaveLength(1);
  });
  it("duplicate step ids in a task", () => {
    const pack = fresh();
    pack.manifest.missionSteps["lounge"]![1]!.id = "reservation";
    expect(errorsAt(pack, "missionSteps.lounge[1].id")).toHaveLength(1);
  });
  it("requiresStep that does not exist, and a step that requires itself", () => {
    const pack = fresh();
    pack.manifest.missionSteps["lounge"]![2]!.requiresStep = { task: "programme", step: "ghost" };
    expect(errorsAt(pack, "missionSteps.lounge[2].requiresStep")).toHaveLength(1);
    const own = fresh();
    own.manifest.missionSteps["lounge"]![2]!.requiresStep = { task: "lounge", step: "guest-list" };
    expect(errorsAt(own, "missionSteps.lounge[2].requiresStep")).toHaveLength(1);
  });
  it("earliestDay outside the chapter", () => {
    const pack = fresh();
    pack.manifest.missionSteps["lounge"]![0]!.earliestDay = 40;
    expect(errorsAt(pack, "missionSteps.lounge[0].earliestDay")).toHaveLength(1);
  });
  it("a last step that cannot be done before the final day", () => {
    const pack = fresh();
    pack.manifest.missionSteps["programme"]![3]!.earliestDay = 15;
    expect(errorsAt(pack, "missionSteps.programme[3].earliestDay")).toHaveLength(1);
  });
  it("steps that require each other in a loop", () => {
    const pack = fresh();
    pack.manifest.missionSteps["lounge"]![0]!.requiresStep = { task: "lounge", step: "guest-list" };
    expect(errorsAt(pack, "missionSteps.lounge").length).toBeGreaterThan(0);
  });
  it("a setback that leaves too little time to recover", () => {
    const pack = fresh();
    pack.manifest.setbacks[3]!.day = 14;
    pack.emails.find((e) => e.id === "setback-parade")!.day = 14;
    expect(errorsAt(pack, "setbacks[3].targets")).toHaveLength(1);
  });
  it("a setback whose mail is missing or on another day", () => {
    const pack = fresh();
    pack.manifest.setbacks[0]!.mail = "no-mail";
    pack.manifest.setbacks[1]!.mail = "setback-parade";
    expect(errorsAt(pack, "setbacks[0].mail")).toHaveLength(1);
    expect(errorsAt(pack, "setbacks[1].mail")).toHaveLength(1);
  });
  it("a setback that reopens a step that costs cash, or names an unknown step", () => {
    const pack = fresh();
    pack.manifest.setbacks[0]!.targets.push({ task: "lounge", step: "deposit" });
    pack.manifest.setbacks[0]!.targets.push({ task: "lounge", step: "ghost" });
    expect(errorsAt(pack, "setbacks[0].targets[3]")).toHaveLength(1);
    expect(errorsAt(pack, "setbacks[0].targets[4]")).toHaveLength(1);
  });
  it("a mail that confirms a step before the step opens", () => {
    const pack = fresh();
    pack.emails.find((e) => e.id === "visit-lounge")!.day = 3;
    const found = check(pack).filter(
      (f) => f.level === "error" && f.file === "emails.json" && f.path.endsWith("confirmsStep"),
    );
    expect(found.length).toBeGreaterThan(0);
  });
});

describe("pop-up channels", () => {
  const popUp = (pack: ChapterPack, id: string) => pack.campaign.events.find((e) => e.id === id)!;

  it("requires a channel on every event without a location", () => {
    const pack = fresh();
    delete popUp(pack, "cookies").channel;
    const errors = check(pack).filter((f) => f.level === "error");
    expect(errors.some((f) => f.path.endsWith("channel") && f.message.includes("cookies"))).toBe(
      true,
    );
  });
  it("allows a visit only from someone who works at the embassy", () => {
    const pack = fresh();
    Object.assign(popUp(pack, "cookies"), { channel: "visit", remoteText: "A note." });
    const errors = check(pack).filter((f) => f.level === "error");
    expect(errors.some((f) => f.message.includes("does not work at the embassy"))).toBe(true);
  });
  it("accepts a visit from embassy staff with a remoteText", () => {
    const pack = fresh();
    Object.assign(popUp(pack, "rivalry"), { channel: "visit", remoteText: "A note." });
    expect(check(pack).filter((f) => f.level === "error")).toEqual([]);
  });
  it("requires an inPersonText for a call from outside the embassy", () => {
    const pack = fresh();
    delete popUp(pack, "cookies").inPersonText;
    const errors = check(pack).filter((f) => f.level === "error");
    expect(errors.some((f) => f.message.includes("needs an inPersonText"))).toBe(true);
  });
  it("rejects an unknown block in a character's hours", () => {
    const pack = fresh();
    pack.campaign.characters[0]!.hours = ["night" as never];
    const errors = check(pack).filter((f) => f.level === "error");
    expect(errors.some((f) => f.path.includes("hours"))).toBe(true);
  });
  it("requires a remoteText for a visit", () => {
    const pack = fresh();
    Object.assign(popUp(pack, "rivalry"), { channel: "visit" });
    delete popUp(pack, "rivalry").remoteText;
    const errors = check(pack).filter((f) => f.level === "error");
    expect(errors.some((f) => f.message.includes("needs a remoteText"))).toBe(true);
  });
  it("warns on stage directions in a call or message", () => {
    const pack = fresh();
    popUp(pack, "cookies").text = "Celeste leans across the table and mentions the room.";
    const warnings = check(pack).filter((f) => f.level === "warning");
    expect(warnings.some((f) => f.message.includes("stage direction"))).toBe(true);
  });
  it("does not check a visit's text for stage directions", () => {
    const pack = fresh();
    Object.assign(popUp(pack, "rivalry"), { channel: "visit", remoteText: "A note." });
    popUp(pack, "rivalry").text = "Pavel leans across the table.";
    const warnings = check(pack).filter((f) => f.message.includes("stage direction"));
    expect(warnings).toEqual([]);
  });
});

describe("content checker on character bios and place substance", () => {
  const errorsOf = (pack: ChapterPack) => check(pack).filter((f) => f.level === "error");
  it("requires a bio and a voice for every character", () => {
    const pack = fresh();
    delete pack.campaign.characters[0]!.bio;
    delete pack.campaign.characters[0]!.voice;
    const errors = errorsOf(pack);
    expect(has(errors, "error", "campaign.json", "characters[0].bio")).toHaveLength(1);
    expect(has(errors, "error", "campaign.json", "characters[0].voice")).toHaveLength(1);
  });
  it("warns when a bio is over its word limit", () => {
    const pack = fresh();
    pack.campaign.characters[0]!.bio = Array(TEXT_LIMITS.characterBio + 1)
      .fill("word")
      .join(" ");
    expect(has(check(pack), "warning", "campaign.json", "characters[0].bio")).toHaveLength(1);
  });
  it("requires a description, regulars and atmosphere for a place", () => {
    const pack = fresh();
    const place = pack.campaign.locations[0]!;
    place.description = " ";
    delete place.regulars;
    delete place.atmosphere;
    const errors = errorsOf(pack);
    expect(has(errors, "error", "campaign.json", "locations[0].description")).toHaveLength(1);
    expect(has(errors, "error", "campaign.json", "locations[0].regulars")).toHaveLength(1);
    expect(has(errors, "error", "campaign.json", "locations[0].atmosphere")).toHaveLength(1);
  });
  it("requires each of the four atmosphere keys", () => {
    const pack = fresh();
    delete pack.campaign.locations[0]!.atmosphere!.evening;
    expect(
      has(errorsOf(pack), "error", "campaign.json", "locations[0].atmosphere.evening"),
    ).toHaveLength(1);
  });
  it("rejects regulars that are not characters", () => {
    const pack = fresh();
    pack.campaign.locations[0]!.regulars = ["nobody"];
    expect(has(errorsOf(pack), "error", "campaign.json", "locations[0].regulars[0]")).toHaveLength(
      1,
    );
  });
  it("warns about over-long place text", () => {
    const pack = fresh();
    const place = pack.campaign.locations[0]!;
    place.description = Array(TEXT_LIMITS.placeDescription + 1)
      .fill("word")
      .join(" ");
    place.atmosphere!.morning = Array(TEXT_LIMITS.placeAtmosphere + 1)
      .fill("word")
      .join(" ");
    const warnings = check(pack);
    expect(has(warnings, "warning", "campaign.json", "locations[0].description")).toHaveLength(1);
    expect(
      has(warnings, "warning", "campaign.json", "locations[0].atmosphere.morning"),
    ).toHaveLength(1);
  });
});

describe("content checker on hospitality scenes", () => {
  it("rejects unknown guests, dangling memory flags and incomplete follow-ups", () => {
    const pack = fresh();
    pack.hospitality[0]!.guest = "nobody";
    const followup = pack.hospitality.find((scene) => scene.stage === "followup")!;
    followup.choices[0]!.flag = "wrong-completion";
    followup.variants![0]!.requiresFlag = "never-set";
    const errors = check(pack).filter((finding) => finding.level === "error");
    expect(
      errors.some((finding) => finding.message.includes('Unknown character id "nobody"')),
    ).toBe(true);
    expect(errors.some((finding) => finding.message.includes("completion flag"))).toBe(true);
    expect(errors.some((finding) => finding.message.includes('Flag "never-set" is read'))).toBe(
      true,
    );
  });
});

describe("invitation content", () => {
  const bad = (change: (pack: ChapterPack) => void) => {
    const pack = fresh();
    change(pack);
    return check(pack).filter((f) => f.level === "error");
  };
  it("needs an answer from everybody, and only from people who exist", () => {
    const errors = bad((pack) => {
      const people = pack.invites!.people;
      people["nobody"] = people["sola"]!;
      delete people["ines"];
    });
    expect(errors.map((f) => f.message).join()).toMatch(/"nobody"/);
    expect(errors.map((f) => f.message).join()).toMatch(/ines/);
  });
  it("needs the time and the place in the lines that suggest one", () => {
    const errors = bad((pack) => {
      pack.invites!.people["sola"]!.busy = "Another time.";
      pack.invites!.people["sola"]!.place = "Another place.";
    });
    expect(errors.map((f) => f.path)).toEqual(["people.sola.busy", "people.sola.place"]);
  });
  it("needs a first meal with everybody who has no scene of their own", () => {
    const errors = bad((pack) => {
      delete pack.invites!.people["sola"]!.table;
    });
    expect(errors.map((f) => f.path)).toEqual(["people.sola.table"]);
  });
  it("needs a place that suits everybody in every part of the day", () => {
    const errors = bad((pack) => {
      for (const venue of pack.campaign.venues)
        if (venue.guests !== "staff") venue.open = ["evening"];
    });
    expect(errors.some((f) => /no place/i.test(f.message))).toBe(true);
    expect(
      bad((pack) => {
        pack.campaign.venues[0]!.notFor = ["nobody"];
      }).some((f) => f.message.includes('"nobody"')),
    ).toBe(true);
  });
});

describe("crisis content", () => {
  const bad = (change: (pack: ChapterPack) => void) => {
    const pack = fresh();
    change(pack);
    return check(pack).filter((f) => f.file === "crises.json");
  };
  const paths = (findings: Finding[]) => findings.map((f) => f.path);

  it("accepts the authored crises", () => {
    expect(bad(() => {})).toEqual([]);
  });
  it("rejects unknown references, keys and meters", () => {
    const findings = bad((pack) => {
      const c = pack.crises![0]!;
      c.npc = "nobody";
      c.stakes[0]!.lostTrust = { nobody: -1 };
      c.stakes[1]!.favourFrom = "nobody";
      c.stakes[2]!.reopen = { task: "clearance", step: "nothing" };
      (c.stakes[0] as unknown as Record<string, unknown>)["typo"] = true;
      (c.stakes[1]!.scar as Record<string, number>)["fame"] = 3;
    });
    expect(findings.filter((f) => f.level === "error").length).toBeGreaterThanOrEqual(6);
  });
  it("holds the shape of a crisis", () => {
    const findings = bad((pack) => {
      const [a, b] = pack.crises!;
      a!.stakes[2]!.staff = false;
      a!.stakes[0]!.scar = {};
      a!.day = pack.manifest.days;
      b!.stakes.pop();
      b!.day = 8;
      b!.block = 0;
      b!.npc = "anselm";
    });
    expect(paths(findings)).toEqual(
      expect.arrayContaining(["[0].stakes", "[0].day", "[1].stakes", "[1].block"]),
    );
  });
  it("needs the caller to be in, and time left to redo a step", () => {
    const findings = bad((pack) => {
      pack.crises![0]!.block = 3;
      pack.crises![0]!.npc = "anselm";
      pack.crises![2]!.day = 13;
    });
    expect(paths(findings)).toEqual(expect.arrayContaining(["[0].npc", "[2].stakes[1].reopen"]));
  });
  it("warns about long text", () => {
    const findings = bad((pack) => {
      pack.crises![0]!.title = "one two three four five six seven";
    });
    expect(findings).toMatchObject([{ level: "warning", path: "[0].title" }]);
  });
});
