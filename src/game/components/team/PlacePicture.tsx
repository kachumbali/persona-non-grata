import type { CSSProperties } from "react";
import type { Place } from "../../dispatch/types";
import { pictureOf } from "./pictures";

/** The painting of a place, or the part of the town that stands for it. It fills its box. */
export function PlacePicture({ place }: { place: Place }) {
  const { x, y, scale } = place.zoom ?? { x: 50, y: 50, scale: 1 };
  const style = { "--at": `${x}% ${y}%`, "--zoom-in": scale } as CSSProperties;
  return <img className="dp-picture" src={pictureOf(place)} alt="" style={style} />;
}
