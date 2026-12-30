import { beforeEach, describe, expect, it } from "vitest";
import { emptyProgress, nextStep, stepsOf } from "./mission";
import { campaign, missionTasks } from "./rules";
import { useGame } from "./store";
import { appointment, helpersFor, stepWork } from "./visit-plan";

const get = () => useGame.getState();
/** The first step that a colleague can do, and somebody who knows how. */
const plain = () => {
  for (const task of Object.keys(missionTasks())) {
    const step = nextStep(get().missionSteps, task);
    if (step && !step.routes && step.earliestDay <= get().day) {
      const skill = step.skill ?? task;
      const staff = campaign().characters.filter((c) => c.location === "embassy");
      const able = staff.find((c) => c.skills.includes(skill));
      const unable = staff.find((c) => !c.skills.includes(skill));
      if (able && unable) return { task, step, able, unable };
    }
  }
  throw new Error("no plain step");
};
beforeEach(() => {
  get().start({ title: "Mx", name: "Test", portrait: "diplomat-1", bio: "", traits: [] });
  useGame.setState({ events: [], day: 3, missionSteps: emptyProgress() });
});

describe("who can do a step of the visit", () => {
  it("lets somebody with the skill do it, and says why another cannot", () => {
    const { task, step, able, unable } = plain();
    const list = helpersFor(get(), task, step);
    expect(list.find((h) => h.id === able.id)?.problem).toBeUndefined();
    expect(list.find((h) => h.id === unable.id)?.problem).toBe("Does not know this work");
  });
  it("accepts somebody without the skill next to a partner who has it", () => {
    const { task, step, able, unable } = plain();
    const list = helpersFor(get(), task, step, able.id);
    expect(list.find((h) => h.id === unable.id)?.problem).toBeUndefined();
  });
  it("says so when somebody is too tired, trusts too little or is off duty", () => {
    const { task, step, able } = plain();
    const of = () => helpersFor(get(), task, step).find((h) => h.id === able.id)?.problem;
    const state = get().colleagues[able.id]!;
    useGame.setState({ colleagues: { ...get().colleagues, [able.id]: { ...state, fatigue: 85 } } });
    expect(of()).toBe("Too tired");
    useGame.setState({ colleagues: { ...get().colleagues, [able.id]: { ...state, trust: 10 } } });
    expect(of()).toBe("Does not trust you enough");
    useGame.setState({
      block: 3,
      colleagues: { ...get().colleagues, [able.id]: state },
    });
    expect(of()).toBe("Off duty");
  });
  it("keeps a step with several ways for the player", () => {
    const task = Object.keys(missionTasks()).find((t) => stepsOf(t).some((s) => s.routes))!;
    const step = stepsOf(task).find((s) => s.routes)!;
    expect(helpersFor(get(), task, step).every((h) => h.problem === "Only you can do this")).toBe(
      true,
    );
  });
});

describe("planning the work", () => {
  it("queues a colleague at no cost to the player", () => {
    const { task, step, able } = plain();
    expect(get().queue(stepWork(get(), { task, step, worker: able.id, overload: true }))).toBe(
      true,
    );
    expect(get().pending[0]).toMatchObject({ worker: able.id, task, step: step.id, timeCost: 0 });
  });
  it("queues the player, faster for a fee", () => {
    const { task, step } = plain();
    const slow = stepWork(get(), { task, step, worker: "self" });
    const fast = stepWork(get(), { task, step, worker: "self", express: true });
    expect(fast.timeCost).toBe(Math.max(1, slow.timeCost! - 1));
    expect(fast.cashCost).toBe(slow.cashCost! + 250);
  });
  it("plans the appointment of the place where the player is", () => {
    useGame.setState({ location: "ministry" });
    const slow = appointment(get());
    expect(slow).toMatchObject({ location: "ministry", timeCost: 2 });
    expect(appointment(get(), true)).toMatchObject({ timeCost: 1, service: "driver" });
    expect(get().queue(slow)).toBe(true);
  });
});
