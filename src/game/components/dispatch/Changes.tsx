import type { DispatchPack } from "../../dispatch/types";
import { signed } from "./Frame";

/** What a result brought: in words, and what it did to the two numbers. */
export function Changes({
  pack,
  got,
  c = 0,
  o = 0,
  hidden = false,
}: {
  pack: DispatchPack;
  got?: string | undefined;
  c?: number | undefined;
  o?: number | undefined;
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
      {(["c", "o"] as const).map((id) => {
        const change = id === "c" ? c : o;
        return change ? (
          <li key={id} data-good={change > 0}>
            {pack.numbers[id].name} {signed(change)}
          </li>
        ) : null;
      })}
    </ul>
  );
}
