import type { CSSProperties } from "react";
import town from "@/assets/port-hesperia.jpg";
import type { View } from "./Frame";
import { Face } from "./people";

/** Something on the map that can be tapped: a job by its number, or somebody by their face. */
export interface Spot {
  id: string;
  place: string;
  number?: number;
  face?: string;
  /** Whoever goes there walks over from the embassy and carries this number. */
  walker?: { who: string; number: number } | undefined;
}

/**
 * The town with everything that is on today. The list beside it holds the same as real buttons,
 * so the pins stay out of the way of the keyboard and of screen readers.
 */
export function TownMap({
  pack,
  game,
  spots,
  onOpen,
}: Omit<View, "onMenu"> & { spots: Spot[]; onOpen: (id: string) => void }) {
  const home = pack.places["embassy"]!;
  return (
    <div className="dp-map-side">
      <div className="dp-map">
        <img src={town} alt="" />
        <div aria-hidden>
          {spots.map((spot) => {
            const place = pack.places[spot.place]!;
            // Two at one place stand side by side.
            const here = spots.filter((other) => sameSpot(pack.places[other.place]!, place));
            const at = {
              "--x": `${place.x}%`,
              "--y": `${place.y}%`,
              "--shift": here.indexOf(spot) - (here.length - 1) / 2,
              "--home-x": `${home.x}%`,
              "--home-y": `${home.y}%`,
            } as CSSProperties;
            return (
              <div key={spot.id} style={at}>
                <button
                  type="button"
                  tabIndex={-1}
                  className="dp-pin"
                  data-sent={spot.walker !== undefined}
                  onClick={() => onOpen(spot.id)}
                >
                  {spot.face ? (
                    <Face pack={pack} game={game} id={spot.face} size={42} />
                  ) : (
                    <span className="dp-number">{spot.number}</span>
                  )}
                  {here[0] === spot && <span className="dp-place">{place.name}</span>}
                </button>
                {spot.walker && (
                  <span key={spot.walker.who} className="dp-walker">
                    <Face pack={pack} game={game} id={spot.walker.who} size={42} />
                    <span className="dp-number">{spot.walker.number}</span>
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const sameSpot = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  a.x === b.x && a.y === b.y;
