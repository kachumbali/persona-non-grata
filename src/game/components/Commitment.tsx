import { activeChapter } from "../chapters";
import { describeCommitment } from "../agenda";
import { money } from "../economy";
import type { PendingDecision } from "../rules";

/** One planned thing in a line: what, where, who, and what it costs. */
export function CommitmentLine({ decision }: { decision: PendingDecision }) {
  const d = describeCommitment(decision, activeChapter());
  return (
    <span>
      <strong>{d.what}</strong>
      {d.choice && ` · ${d.choice}`}
      {d.where && ` · ${d.where}`} · {d.who} · {d.dp} DP · {money(d.cash)}
    </span>
  );
}
