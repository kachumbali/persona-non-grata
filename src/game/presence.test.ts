import { describe, expect, it } from "vitest";
import {
  awayText,
  closedText,
  hoursText,
  isPresent,
  nextBlockPresent,
  peopleAt,
  placeHours,
} from "./presence";
import { campaign } from "./rules";

const ids = (location: string, block: number) => peopleAt(location, block).map((c) => c.id);

describe("presence", () => {
  it("keeps only the chef, the administrator and the intern at the embassy in the evening", () => {
    expect(ids("embassy", 0)).toHaveLength(9);
    expect(ids("embassy", 3)).toEqual(["pavel", "maxim", "ketu"]);
  });

  it("follows the opening hours in town", () => {
    for (const closed of ["ministry", "eu", "un"]) {
      expect(ids(closed, 2).length, closed).toBeGreaterThan(0);
      expect(ids(closed, 3), closed).toEqual([]);
    }
    expect(ids("bar", 0)).toEqual([]);
    expect(ids("bar", 3)).toEqual(["fixer", "bar-insurer"]);
    expect(ids("golf", 0)).toEqual(["golf"]);
    expect(placeHours("bar")).toEqual([1, 2, 3]);
    expect(placeHours("golf")).toEqual([0, 1, 2, 3]);
  });

  it("says when an absent person can be found again", () => {
    expect(nextBlockPresent("fixer", 0)).toEqual({ block: 1, tomorrow: false });
    expect(nextBlockPresent("protocol", 3)).toEqual({ block: 0, tomorrow: true });
    expect(awayText("fixer", 0)).toBe("from midday");
    expect(awayText("protocol", 3)).toBe("back in the morning");
    expect(closedText("ministry", 3)).toBe("closed, opens in the morning");
    expect(closedText("bar", 0)).toBe("closed, opens at midday");
    expect(closedText("bar", 1)).toBe("");
  });

  it("describes usual hours", () => {
    const person = (id: string) => campaign().characters.find((c) => c.id === id)!;
    expect(hoursText(person("anselm"))).toBe("morning to afternoon");
    expect(hoursText(person("fixer"))).toBe("midday to evening");
    expect(hoursText(person("pavel"))).toBe("all day and evening");
  });

  it("never leaves the owner of a location lead absent all day", () => {
    for (const event of campaign().events.filter((e) => e.location)) {
      expect(
        [0, 1, 2, 3].some((block) => isPresent(event.npc, block)),
        event.id,
      ).toBe(true);
    }
  });
});
