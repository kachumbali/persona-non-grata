/**
 * The evening cable: what the player reports to Capital, and how it sounds. Capital believes
 * everything, and sometimes it checks. Pure; the texts are in the chapter's cables.json.
 */
import type { CableData } from "./chapters/types";
import type { LogEntry } from "./dispatch/rules";
import { ADVISER_DAY } from "./team";

export type Tone = "plain" | "shine";

export interface CableTopic {
  id: string;
  title: string;
  /** The two ways to report it. */
  plain: string;
  shine: string;
  /** It went wrong. */
  bad: boolean;
}

export interface Cable {
  day: number;
  title: string;
  text: string;
  tone: Tone;
  reply: string;
  /** Points of the HQ meter. */
  hq: number;
  /** The day on which Capital finds out that it was not true. */
  due: number | null;
}

/** Points of the HQ meter when Capital finds out. */
export const FOUND_OUT = -7;
const LOOKS_BACK = 2;

/** What there is to report today. `jobOf` finds the job behind a title. */
export function topicsOf(
  data: CableData,
  log: LogEntry[],
  day: number,
  jobOf: (title: string) => string | undefined,
): CableTopic[] {
  const today = log.filter((entry) => entry.day === day);
  if (!today.length) return [{ id: "quiet", ...data.quiet, bad: false }];
  return today.map(({ title, got, who, c, o }, i) => ({
    id: `${day}/${i}`,
    title,
    plain: `${title}. Result: ${got}.`,
    shine: data.shine[jobOf(title) ?? ""] ?? data.other.replace("{title}", title),
    bad: who === null || c + o < 0,
  }));
}

/** Whether Capital looks into a cable: always before the adviser's visit, later about half. */
const checked = (day: number, seed: number): boolean =>
  day + LOOKS_BACK <= ADVISER_DAY || (day * 7 + seed) % 5 < 3;

export function writeCable(
  data: CableData,
  topic: CableTopic,
  tone: Tone,
  day: number,
  seed: number,
): Cable {
  const replies = data.replies[tone];
  const honest = topic.bad ? 2 : 1;
  return {
    day,
    title: topic.title,
    text: topic[tone],
    tone,
    reply: replies[day % replies.length]!,
    hq: tone === "shine" ? 3 : honest,
    due: tone === "shine" && topic.bad && checked(day, seed) ? day + LOOKS_BACK : null,
  };
}

export const foundOut = (cables: Cable[], day: number): Cable[] =>
  cables.filter((cable) => cable.due === day);
