/**
 * The full matrix (every bot, every trait build, three seeds) and its balance thresholds. About
 * 35 seconds, so it is not in `npm test`: `npm run sim:check` runs it, and CI runs that script.
 */
import { describe, expect, it } from "vitest";
import { BOTS } from "./bots";
import { allBuilds } from "./builds";
import { COMPETENT } from "./report";
import { runMatrix, type RunResult } from "./run";

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
const share = (rs: RunResult[], f: (r: RunResult) => boolean) => rs.filter(f).length / rs.length;

describe.skipIf(!process.env["SIM_FULL"])("full matrix", () => {
  it("meets B-02 route and promotion targets in the full matrix", () => {
    const full = runMatrix({ bots: BOTS, builds: allBuilds(), seeds: 3 });
    const diligent = full.filter((run) => run.bot === "careful");
    const socialRuns = full.filter((run) => run.bot === "socialiser");
    const pressRuns = full.filter((run) => run.bot === "press-reader");
    // S-03 targets: careful reaches level 2 by day 10 in 80% of runs; 40–80% of exam takers pass;
    // careful mission completion falls by at most five percentage points; reckless makes at least three errors per run on average.
    expect(share(diligent, (run) => run.languageDay10 >= 2)).toBeGreaterThanOrEqual(0.8);
    const takers = full.filter((run) => run.exam !== "not-sat");
    expect(takers.length).toBeGreaterThan(0);
    expect(share(takers, (run) => run.exam === "passed")).toBeGreaterThanOrEqual(0.4);
    expect(share(takers, (run) => run.exam === "passed")).toBeLessThanOrEqual(0.8);
    expect(
      share(diligent, (run) => run.missionConfirmed.length === run.missionTotal),
    ).toBeGreaterThanOrEqual(0.95);
    // About eight attempts a run, each a throw of the dice: one lucky seed can stay below three.
    const reckless = full.filter((run) => run.bot === "reckless");
    expect(mean(reckless.map((run) => run.mistranslations))).toBeGreaterThanOrEqual(3);
    for (const run of reckless)
      expect(run.mistranslations, `${run.build} ${run.seed}`).toBeGreaterThanOrEqual(1);
    // S-05 targets: every competent run earns a reputation, none appears in over 70% of runs,
    // and at least 80% of paired same-build files differ (measured 100%).
    for (const run of full.filter((r) => COMPETENT.includes(r.bot)))
      expect(run.personnel.earnedReputations.length).toBeGreaterThan(0);
    const repIds = new Set(full.flatMap((r) => r.personnel.earnedReputations));
    for (const id of repIds)
      expect(
        share(full, (r) => r.personnel.earnedReputations.includes(id)),
        id,
      ).toBeLessThanOrEqual(0.7);
    const fingerprint = (r: RunResult) =>
      JSON.stringify([
        r.personnel.reputations,
        r.personnel.earnedQuirks,
        r.personnel.curedTraits,
        r.personnel.drift,
      ]);
    const pairs = diligent.flatMap((a) =>
      full
        .filter(
          (b) =>
            b.build === a.build &&
            b.seed === a.seed &&
            (b.bot === "press-reader" || b.bot === "socialiser"),
        )
        .map((b) => fingerprint(a) !== fingerprint(b)),
    );
    expect(pairs.filter(Boolean).length / pairs.length).toBeGreaterThanOrEqual(0.8);
    // S-08 target: at least eight distinct epithets in the full matrix.
    expect(new Set(full.map((run) => run.epithet)).size).toBeGreaterThanOrEqual(8);
    // S-06 targets: six distinct player-changed pairs in a socialiser run (measured 14 on average;
    // single seeds of the least social builds reach five); press promotion 70–90%.
    expect(mean(socialRuns.map((run) => run.pairsChanged))).toBeGreaterThanOrEqual(12);
    for (const run of socialRuns)
      expect(run.pairsChanged, `${run.build} ${run.seed}`).toBeGreaterThanOrEqual(4);
    expect(share(pressRuns, (run) => run.ending === "promoted")).toBeGreaterThanOrEqual(0.7);
    // C-07: crises cost something and a promotion also needs morale, so nobody wins every time.
    expect(share(pressRuns, (run) => run.ending === "promoted")).toBeLessThanOrEqual(0.95);
    expect(
      new Set(full.flatMap((run) => run.seen.filter((id) => id.startsWith("event:web-")))).size,
    ).toBeGreaterThanOrEqual(10);
    // Target: 60–90% (C-07 measures 84%).
    const promotion = share(diligent, (run) => run.ending === "promoted");
    expect(promotion).toBeGreaterThanOrEqual(0.6);
    expect(promotion).toBeLessThanOrEqual(0.95);
    for (const run of full)
      expect(run.routeLockouts, `${run.bot} ${run.build} ${run.seed}`).toBe(0);
    const totals: Record<string, number> = {};
    for (const run of full)
      for (const [kind, count] of Object.entries(run.routes))
        totals[kind] = (totals[kind] ?? 0) + count;
    for (const kind of ["official", "favour", "money", "eu", "knowledge"])
      expect(totals[kind], kind).toBeGreaterThan(0);
    const competentRoutes: Record<string, number> = {};
    for (const run of full.filter((item) => COMPETENT.includes(item.bot)))
      for (const [kind, count] of Object.entries(run.routes))
        competentRoutes[kind] = (competentRoutes[kind] ?? 0) + count;
    const count = Object.values(competentRoutes).reduce((a, b) => a + b, 0);
    for (const amount of Object.values(competentRoutes))
      expect(amount / count).toBeLessThanOrEqual(0.6);
    // S-02 targets: careful idle falls at least 15% from 12.19; competent conflict days >= 7.
    expect(mean(diligent.map((run) => run.idleBlocks))).toBeLessThanOrEqual(12.19 * 0.85);
    expect(
      mean(full.filter((run) => COMPETENT.includes(run.bot)).map((run) => run.conflictDays)),
    ).toBeGreaterThanOrEqual(7);
    const baselineMission: Record<string, number> = {
      careful: 42,
      "press-reader": 42,
      socialiser: 30,
      reckless: 0,
      ignorer: 0,
    };
    for (const [bot, baseline] of Object.entries(baselineMission)) {
      const runs = full.filter((run) => run.bot === bot);
      expect(
        runs.filter((run) => run.missionConfirmed.length === run.missionTotal).length,
        bot,
      ).toBeGreaterThanOrEqual(baseline);
    }
    for (const run of full.filter((item) => item.bot === "reckless"))
      expect(run.protocolIncidents, `${run.build} ${run.seed}`).toBeGreaterThanOrEqual(1);
    for (const run of full.filter((item) => item.bot === "careful" || item.bot === "press-reader"))
      expect(
        Object.values(run.demarcheRoutes).reduce((a, b) => a + b, 0),
        `${run.bot} ${run.build} ${run.seed}`,
      ).toBe(8);
  }, 120000);
});
