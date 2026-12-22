/**
 * The first day explains itself: one sentence from a colleague when it is first of use, in place
 * of a briefing. Pure; the wording is in posting-briefing.json. A tip that was read is kept with
 * the other first-day things in `firstHour.opened`.
 */
import type { BriefingTip, ChapterPack, TipMoment } from "./chapters/types";
import { playerTime } from "./economy";
import type { GameState } from "./store";

type Input = Pick<GameState, "day" | "block" | "location" | "pending" | "firstHour">;

export function currentTip(
  g: Input,
  view: "city" | "place",
  chapter: ChapterPack,
): BriefingTip | null {
  if (g.day !== 1 || g.firstHour.dismissed) return null;
  const atOffice = g.location === chapter.manifest.officeLocation;
  const applies: Record<TipMoment, boolean> = {
    town: g.block === 0 && view === "city",
    office: view === "place" && atOffice,
    away: !atOffice,
    planned: g.block === 0 && g.pending.some((p) => playerTime(p) > 0),
    midday: g.block === 1,
    afternoon: g.block === 2,
  };
  return (
    chapter.postingBriefing.tips.find(
      (tip) => applies[tip.when] && !g.firstHour.opened.includes(`tip:${tip.id}`),
    ) ?? null
  );
}
