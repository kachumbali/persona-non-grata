/** What the last block did: goodwill changes with their causes, then everything else. Pure. */
import type { GoodwillChange } from "./rules";
import type { LogEntry } from "./store";

export interface Recap {
  changes: GoodwillChange[];
  lines: string[];
}

export function recapOf(report: LogEntry[], history: GoodwillChange[]): Recap {
  const unused = [...history];
  const changes: GoodwillChange[] = [];
  const lines: string[] = [];
  for (const entry of report) {
    const at = unused
      .map((c) => c.day === entry.day && c.time === entry.time && c.text === entry.text)
      .lastIndexOf(true);
    const change = at >= 0 ? unused.splice(at, 1)[0] : undefined;
    if (
      change &&
      (change.before.confidence !== change.after.confidence ||
        change.before.goodwill !== change.after.goodwill)
    )
      changes.push(change);
    else lines.push(entry.text);
  }
  return { changes, lines };
}
