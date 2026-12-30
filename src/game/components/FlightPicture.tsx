import golf from "@/assets/scenes/golf-club.png";
import airfield from "@/assets/flight/airfield.webp";
import bedroom from "@/assets/flight/bedroom.webp";
import cabin from "@/assets/flight/cabin.webp";
import day from "@/assets/flight/sky-day.webp";
import night from "@/assets/flight/sky-storm.webp";
import goat from "@/assets/things/goat.png";
import lying from "@/assets/things/goat-lying.png";
import plane from "@/assets/things/plane.png";
import type { PrologueStep } from "../chapters/types";

/** The painted pictures of the flight, with the plane, the goats and the sky moving in them. */
export function FlightPicture({ picture }: { picture: PrologueStep["picture"] }) {
  if (picture === "bedroom")
    return (
      <div className="flight-picture" data-picture={picture} aria-hidden>
        <img className="flight-painting" src={bedroom} alt="" />
      </div>
    );
  if (picture === "cabin" || picture === "storm") return <Cabin storm={picture === "storm"} />;
  return (
    <div className="flight-picture" data-picture={picture} aria-hidden>
      <img className="flight-painting" src={picture === "airfield" ? airfield : golf} alt="" />
      <img className="flight-plane" src={plane} alt="" />
      <Goats count={5} />
    </div>
  );
}

const Goats = ({ count }: { count: number }) => (
  <div className="flight-goats">
    {Array.from({ length: count }, (_, i) => (
      <img
        key={i}
        src={i % 3 === 2 ? lying : goat}
        alt=""
        style={{ animationDelay: `${i * -0.4}s` }}
      />
    ))}
  </div>
);

/** The width of one painted strip of sky; three of them fill the windows while they move. */
const SKY = 1440;

/** The inside of the post plane. The windows are holes in the painting, and the sky goes by. */
const Cabin = ({ storm }: { storm: boolean }) => (
  <div className="flight-picture" data-picture={storm ? "storm" : "cabin"} aria-hidden>
    <div className="cabin">
      <svg viewBox="0 0 1536 768" preserveAspectRatio="xMidYMid slice">
        <g className="cabin-clouds">
          {[0, 1, 2].map((i) => (
            <image
              key={i}
              href={storm ? night : day}
              x={i * SKY - i}
              y="112"
              width={SKY}
              height="240"
            />
          ))}
        </g>
        <rect y="112" width="1536" height="240" className="cabin-flash" />
      </svg>
      <img className="flight-painting" src={cabin} alt="" />
      <Goats count={4} />
    </div>
  </div>
);
