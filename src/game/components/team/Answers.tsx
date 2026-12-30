import { useEffect, useRef } from "react";
import type { Moment } from "../../dispatch/rules";

/** What the player can say. The buttons keep their space until the question has been told. */
export function Answers({
  now,
  asked,
  onAnswer,
  dp = 0,
}: {
  now: Pick<Moment, "id" | "waiting">;
  asked: boolean;
  onAnswer: (index: number) => void;
  /** What an answer costs, in Diplo-Points. */
  dp?: number;
}) {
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
          onClick={() => onAnswer(a.index)}
        >
          {a.say}
          {dp > 0 && ` · ${dp} DP`}
        </button>
      ))}
    </div>
  );
}
