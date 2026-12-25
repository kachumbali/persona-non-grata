import { useEffect, useRef } from "react";
import type { Moment } from "../../dispatch/rules";
import { useDispatch } from "../../dispatch/store";

/** What the player can say. The buttons keep their space until the question has been told. */
export function Answers({ now, asked }: { now: Moment; asked: boolean }) {
  const answer = useDispatch((s) => s.answer);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (asked) first.current?.focus({ preventScroll: true });
  }, [asked, now.id]);
  if (!now.waiting) return null;
  return (
    <div className="dp-answers" style={asked ? undefined : { visibility: "hidden" }}>
      {now.waiting.map((a, i) => (
        <button
          key={a.index}
          ref={i === 0 ? first : undefined}
          type="button"
          className="retro-button dp-answer"
          onClick={() => answer(a.index)}
        >
          {a.say}
        </button>
      ))}
    </div>
  );
}
