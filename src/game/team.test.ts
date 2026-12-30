import { describe, expect, it } from "vitest";
import {
  answerNow,
  assign,
  canDo,
  closeNow,
  doJob,
  endBlock,
  faxes,
  free,
  holdMeeting,
  inPack,
  jobs,
  meetingOpen,
  newTeam,
  openFax,
  PULL,
  secretaryCall,
  startTalk,
  startVisit,
  talks,
  teamPack,
  untilOf,
  visitable,
  type Team,
} from "./team";

const pack = teamPack();
const start = () => newTeam(pack, "diplomat-1");
/** Close everything that is waiting; a question gets its first answer. */
function drain(team: Team): Team {
  let t = team;
  for (let i = 0; t.play.now && i < 60; i++)
    t = t.play.now.waiting ? answerNow(pack, t, t.play.now.waiting[0]!.index) : closeNow(pack, t);
  expect(t.play.now).toBeNull();
  expect(t.queue).toEqual([]);
  return t;
}
const end = (team: Team, day: number, block: number, home = true) =>
  endBlock(pack, team, { day, block, home });
/** Lets a whole day pass and plays every scene. */
const day = (team: Team, n: number) =>
  [0, 1, 2, 3].reduce((t, block) => drain(end(t, n, block)), team);

describe("the jobs of a day", () => {
  it("start with four on Day 1, and a meeting to give them out", () => {
    const team = start();
    expect(jobs(pack, team).map((j) => j.id)).toEqual(["permit", "diesel", "plaque", "story"]);
    expect(meetingOpen(team, 0)).toBe(true);
    expect(meetingOpen(holdMeeting(team), 0)).toBe(false);
    expect(meetingOpen(team, 3)).toBe(false);
  });

  it("say until when somebody can go, and what of the adviser’s list depends on them", () => {
    const [permit, diesel, plaque] = jobs(pack, start());
    expect(untilOf(pack, "permit")).toBe(0);
    expect(untilOf(pack, "diesel")).toBe(2);
    expect(permit!.check).toBe("The plane");
    expect(diesel!.check).toBe("The light in the embassy");
    expect(plaque!.check).toBeUndefined();
  });

  it("send one colleague to one job, and move them to another", () => {
    let team = assign(pack, start(), "permit", "sola", 0);
    expect(jobs(pack, team)[0]!.who).toBe("sola");
    expect(free(pack, team)).toEqual(["anselm", "bianca"]);
    team = assign(pack, team, "story", "sola", 0);
    expect(jobs(pack, team).map((j) => j.who)).toEqual([null, null, null, "sola"]);
    team = assign(pack, team, "story", null, 0);
    expect(jobs(pack, team).every((j) => !j.who)).toBe(true);
  });

  it("give a result as a scene when the part of the day ends", () => {
    const team = end(assign(pack, start(), "permit", "sola", 0), 1, 0);
    expect(team.play.now).toMatchObject({ title: "Get the landing permit" });
    expect(team.play.now!.faces[0]).toBe("sola");
    expect(team.play.facts["permit"]).toBeTruthy();
    const after = drain(team);
    expect(jobs(pack, after)[0]!.state).toBe("done");
    // One job a day.
    expect(free(pack, after)).toEqual(["anselm", "bianca"]);
    expect(assign(pack, after, "story", "sola", 1)).toBe(after);
  });

  it("are lost when nobody goes in time", () => {
    const team = end(start(), 1, 0);
    expect(team.play.now).toMatchObject({ title: "Get the landing permit", nobody: true });
    expect(jobs(pack, drain(team)).map((j) => j.state)).toEqual(["done", "open", "open", "open"]);
    expect(assign(pack, drain(team), "permit", "anselm", 1).play.sent["permit"]).toBeUndefined();
  });

  it("can be done by the player, at once", () => {
    const team = doJob(pack, start(), "story");
    expect(team.play.now!.waiting!.length).toBeGreaterThan(1);
    const after = drain(team);
    expect(jobs(pack, after)[3]!.state).toBe("done");
    expect(canDo(pack, after, "story", 0)).toBe(false);
    expect(canDo(pack, after, "permit", 0)).toBe(true);
    expect(canDo(pack, after, "permit", 1)).toBe(false);
  });

  it("move the two numbers by a readable amount", () => {
    const team = end(assign(pack, start(), "permit", "sola", 0), 1, 0);
    const now = team.play.now!;
    expect(PULL).toBe(3);
    expect(Math.abs(now.c)).toBeLessThanOrEqual(5);
    expect(team.play.c).toBe(5 + now.c);
  });
});

describe("faxes, calls and people", () => {
  it("keeps every fax of the day until it is answered", () => {
    let team = start();
    expect(faxes(pack, team).map((f) => f.open)).toEqual([false, true]);
    team = openFax(pack, team, 1);
    expect(team.play.now!.fax!.secret).toBe(true);
    // Put away without an answer: it is still there.
    expect(faxes(pack, closeNow(pack, team))[1]!.open).toBe(true);
    team = closeNow(pack, answerNow(pack, openFax(pack, team, 1), 1));
    expect(team.play.facts["visit"]).toBe("secret");
    expect(faxes(pack, team)[1]).toMatchObject({ open: false });
  });

  it("counts the faxes nobody answered at the end of the day", () => {
    const night = endBlock(pack, start(), { day: 1, block: 3, home: true });
    expect(night.lapsed).toEqual(["The visit is a secret"]);
  });

  it("adds a job when the answer to a fax makes one", () => {
    let team = day(start(), 1);
    expect(jobs(pack, team).map((j) => j.id)).not.toContain("protest");
    const cheese = faxes(pack, team).find((f) => f.subject === "Cheese")!;
    team = closeNow(pack, answerNow(pack, openFax(pack, team, cheese.index), 0));
    expect(jobs(pack, team).map((j) => j.id)).toContain("protest");
  });

  it("rings in the afternoon, and somebody else answers when the player is out", () => {
    const calm = [0, 1].reduce((t, b) => (b ? end(t, 1, b) : drain(end(t, 1, b))), start());
    let team: Team = calm;
    while (team.play.now && !team.play.now.phone) team = closeNow(pack, team);
    expect(team.play.now).toMatchObject({ phone: true, faces: ["bianca"] });
  });

  it("lets the player visit somebody once a day", () => {
    const team = start();
    expect(visitable(pack, team, "ndao")).toBe(true);
    const after = drain(startVisit(pack, team, "ndao"));
    expect(after.play.memories.some((m) => m.who === "ndao")).toBe(true);
    expect(visitable(pack, after, "ndao")).toBe(false);
    expect(visitable(pack, after, "pavel")).toBe(false);
  });

  it("offers the evening talks in the evening, and there is time for one", () => {
    const team = start();
    expect(talks(pack, team, 2)).toEqual([]);
    expect(talks(pack, team, 3).map((t) => t.who)).toEqual(["sola", "ketu", "bianca"]);
    expect(talks(pack, drain(startTalk(pack, team, 0)), 3)).toEqual([]);
  });

  it("calls about a job that runs out now and that somebody could do", () => {
    const team = start();
    expect(secretaryCall(pack, team, 0)).toBeNull();
    const call = secretaryCall(pack, team, 2)!;
    expect(call.job).toBe("diesel");
    expect(free(pack, team)).toContain(call.who);
    expect(secretaryCall(pack, assign(pack, team, "diesel", "anselm", 2), 2)!.job).toBe("plaque");
  });
});

describe("the days", () => {
  it("bring the adviser on the evening of Day 3 and end with her report", () => {
    let team = day(day(start(), 1), 2);
    expect(jobs(pack, team).length).toBe(6);
    team = [0, 1].reduce((t, block) => drain(end(t, 3, block)), team);
    team = end(team, 3, 2);
    const titles: string[] = [];
    while (team.play.now) {
      titles.push(team.play.now.title);
      const { waiting } = team.play.now;
      team = waiting ? answerNow(pack, team, waiting[0]!.index) : closeNow(pack, team);
    }
    expect(titles).toContain("Six o’clock: the landing");
    expect(titles.at(-1)).toBe("What the adviser writes");
  });

  it("go on to the last day without her, with jobs as long as there are any", () => {
    let team = start();
    const counts: number[] = [];
    for (let n = 1; n <= 14; n++) {
      expect(team.play.day).toBe(n);
      counts.push(jobs(pack, team).length);
      team = day(team, n);
    }
    expect(team.play.day).toBe(15);
    expect(counts.slice(0, 3)).toEqual([4, 5, 6]);
    expect(counts[3]).toBeGreaterThan(0);
  });

  it("leaves no job out, whoever plays", () => {
    const later = pack.days.filter((d) => d.day > 3);
    expect(later.length).toBe(12);
    for (const d of later) expect(d.call).toBeUndefined();
  });
});

describe("saving", () => {
  it("reads its own state back and refuses anything else", () => {
    const team = end(assign(pack, start(), "permit", "sola", 0), 1, 0);
    expect(inPack(pack, JSON.parse(JSON.stringify(team)))).toEqual(team);
    expect(inPack(pack, undefined)).toBeNull();
    expect(inPack(pack, { play: {} })).toBeNull();
    const broken = { ...team, play: { ...team.play, jobs: ["gone"] } };
    expect(inPack(pack, broken)).toBeNull();
  });
});
