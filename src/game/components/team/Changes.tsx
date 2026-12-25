import type { DispatchPack, Mark } from "../../dispatch/types";
import type { Moment } from "../../dispatch/rules";
import { Portrait } from "../Portrait";
import { MarkSign } from "./MarkSign";
import { nameOf, signed } from "./words";

/** What a result brought: in words, on the adviser's list and for the two numbers. */
export function Changes({
  pack,
  got,
  c = 0,
  o = 0,
  checks = [],
  memory,
  hidden = false,
}: {
  pack: DispatchPack;
  got?: string | undefined;
  c?: number | undefined;
  o?: number | undefined;
  /** Lines of the adviser's list that look different now. */
  checks?: { id: string; label: string; mark: Mark }[];
  /** Who does not forget this. */
  memory?: Moment["memory"] | undefined;
  /** Keeps its space, but does not show the result yet. */
  hidden?: boolean;
}) {
  return (
    <ul
      key={String(hidden)}
      className="talk-changes dp-changes"
      aria-label="What you got"
      style={hidden ? { visibility: "hidden" } : undefined}
    >
      {got && <li>{got}</li>}
      {checks.map((check) => (
        <li key={check.id} className="dp-check-chip">
          <MarkSign mark={check.mark} />
          <span>{check.label}</span>
        </li>
      ))}
      {(["c", "o"] as const).map((id) => {
        const change = id === "c" ? c : o;
        return change ? (
          <li key={id} data-good={change > 0}>
            {pack.numbers[id].name} {signed(change)}
          </li>
        ) : null;
      })}
      {memory && (
        <li className="dp-memory-chip" data-likes={Math.sign(memory.likes)}>
          <span aria-hidden>
            <Portrait portrait={pack.people[memory.who]!.portrait} size={24} />
          </span>
          <span>
            {nameOf(pack, memory.who)} will remember this
            {memory.likes > 0 && " and likes you more"}
            {memory.likes < 0 && " and likes you less"}
          </span>
        </li>
      )}
    </ul>
  );
}
