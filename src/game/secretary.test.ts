import { beforeEach, describe, expect, it } from "vitest";
import { activeChapter, type ScreenId } from "./chapters";
import { fill, listed, pickSecretary, secretaryOf } from "./secretary";
import { nextWord } from "./secretary-words";
import { useGame } from "./store";

const data = activeChapter().secretary!;

describe("the secretary", () => {
  it("is a man or a woman, by chance", () => {
    expect(secretaryOf(data, pickSecretary(data, 0.1), "diplomat-1").gender).toBe("female");
    expect(secretaryOf(data, pickSecretary(data, 0.9), "diplomat-1").gender).toBe("male");
    expect(pickSecretary(data, 1)).toBe("theo");
  });

  it("never has the face of the player", () => {
    const { portrait, spare } = data.people[0]!;
    expect(secretaryOf(data, "clara", "diplomat-1").portrait).toBe(portrait);
    expect(secretaryOf(data, "clara", portrait).portrait).toBe(spare);
  });

  it("is there in saves from before there was one", () => {
    expect(secretaryOf(data, "", "diplomat-1").name).toBe("Clara Winkel");
  });

  it("fills in names and lists", () => {
    expect(fill("{a} and {b}, {a}", { a: "Sola", b: 3 })).toBe("Sola and 3, Sola");
    expect(listed(["a"])).toBe("a");
    expect(listed(["a", "b", "c"])).toBe("a, b and c");
  });
});

describe("what the secretary says now", () => {
  const g = () => useGame.getState();
  const says = (screen: ScreenId = "embassy") => nextWord(g(), screen);
  beforeEach(() => {
    g().start({ title: "Dr", name: "T", portrait: "diplomat-1", bio: "", traits: [] });
    g().arrive([]);
  });

  it("invites to the meeting, then passes on what is new, then explains", () => {
    expect(says()).toMatchObject({ kind: "invite" });
    expect(says()!.text).toContain("4 jobs");
    g().holdMeeting();
    expect(says()).toMatchObject({ kind: "text" });
    g().readTexts(g().texts.length);
    expect(says()).toMatchObject({ kind: "tip", id: "tip:office" });
    g().markFirstHour("tip:office");
    expect(says()).toBeNull();
    // A place seen for the first time.
    expect(says("golf")).toMatchObject({ kind: "tip", id: "tip:note-golf" });
  });

  it("calls when a job runs out and somebody could still go", () => {
    g().holdMeeting();
    g().advance();
    g().closeScene();
    g().advance();
    while (g().team!.play.now) {
      const { waiting } = g().team!.play.now!;
      if (waiting) g().answerScene(waiting[0]!.index);
      else g().closeScene();
    }
    expect(g().block).toBe(2);
    const call = says()!;
    expect(call.kind).toBe("call");
    expect(call.call!.job).toBe("diesel");
    g().callDone();
    expect(says()!.kind).toBe("text");
  });

  it("says nothing unasked to somebody who knows the game", () => {
    g().start({
      title: "Dr",
      name: "T",
      portrait: "diplomat-1",
      bio: "",
      traits: [],
      firstHourDone: true,
    });
    expect(says("golf")).toBeNull();
  });
});
