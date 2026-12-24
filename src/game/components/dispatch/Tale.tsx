import type { ReactNode } from "react";
import type { DispatchState } from "../../dispatch/rules";
import type { DispatchPack } from "../../dispatch/types";
import { Face } from "./people";
import { nameOf } from "./words";
import { PlacePicture } from "./PlacePicture";

/**
 * A story is told: the place fills the screen, the people stand in it, and the words are on a
 * card below them. Paragraphs that are not told yet keep their space, so that nothing jumps.
 */
export function Tale({
  pack,
  game,
  place,
  faces,
  kind,
  where,
  title,
  picked,
  lines,
  shown,
  children,
}: {
  pack: DispatchPack;
  game: DispatchState;
  place: string;
  faces: string[];
  /** Nobody went, or the phone rings. */
  kind?: "nobody" | "phone" | "dark" | undefined;
  where: ReactNode;
  title: string;
  /** What the player just said. */
  picked?: string | undefined;
  lines: string[];
  shown: number;
  children?: ReactNode;
}) {
  const here = pack.places[place]!;
  const [left, right] = kind === "nobody" ? [undefined, faces[0]] : faces;
  return (
    <div className="dp-tale" data-kind={kind}>
      <PlacePicture place={here} />
      <div className="dp-tale-front">
        <div className="dp-people">
          {left ? (
            <figure className="dp-person">
              <Face pack={pack} game={game} id={left} size={144} />
              <figcaption>{nameOf(pack, left)}</figcaption>
            </figure>
          ) : (
            <figure className="dp-person" data-empty="true">
              <span className="dp-face" aria-hidden>
                ?
              </span>
              <figcaption>Nobody went</figcaption>
            </figure>
          )}
          {right && (
            <figure className="dp-person" data-side="right">
              <Face pack={pack} game={game} id={right} size={144} />
              <figcaption>{nameOf(pack, right)}</figcaption>
            </figure>
          )}
        </div>
        <section className="dp-card" aria-label={title}>
          <p className="dp-where">{where}</p>
          <h2 className="dp-title">{title}</h2>
          {picked && (
            <p className="dp-picked">
              <span>You:</span> {picked}
            </p>
          )}
          <div className="dp-lines" aria-live="polite">
            {lines.map((text, i) => (
              <p
                key={i}
                data-told={i < shown}
                style={i < shown ? undefined : { visibility: "hidden" }}
              >
                {text}
              </p>
            ))}
          </div>
          {children}
        </section>
      </div>
    </div>
  );
}
