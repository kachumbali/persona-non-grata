import type { DispatchPack, Fit } from "../../dispatch/types";
import { YOU, type DispatchState } from "../../dispatch/rules";
import { Portrait } from "../Portrait";

export const nameOf = (pack: DispatchPack, id: string): string =>
  id === YOU ? "You" : (pack.people[id]?.name ?? id);

/** A face for the eye only: the name always stands beside it. */
export function Face({
  pack,
  game,
  id,
  size,
}: {
  pack: DispatchPack;
  game: DispatchState;
  id: string;
  size: number;
}) {
  const portrait = id === YOU ? game.face : pack.people[id]?.portrait;
  return (
    <span className="dp-face" aria-hidden>
      <Portrait {...(portrait ? { portrait } : {})} size={size} />
    </span>
  );
}

const FIT: Record<Fit, string> = { good: "Good", maybe: "Maybe", risky: "Risky" };

/** How well a person fits a job, in a word and a colour. */
export function FitSign({ fit }: { fit: Fit | null }) {
  return (
    fit && (
      <span className="dp-fit" data-fit={fit}>
        {FIT[fit]}
      </span>
    )
  );
}

/** “Anselm”, “Anselm and Sola”, “Anselm, Sola and Pavel”. */
export const listed = (names: string[]): string =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
