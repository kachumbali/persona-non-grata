import golf from "@/assets/scenes/golf-club.png";
import goat from "@/assets/things/goat.png";
import lying from "@/assets/things/goat-lying.png";
import hay from "@/assets/things/hay.png";
import suitcase from "@/assets/things/suitcase.png";
import plane from "@/assets/things/plane.png";
import type { PrologueStep } from "../chapters/types";

/** The pictures of the flight: painted places, and a plane drawn here because nobody painted it. */
export function FlightPicture({ picture }: { picture: PrologueStep["picture"] }) {
  if (picture === "bedroom") return <Bedroom />;
  if (picture === "airfield") return <Airfield />;
  if (picture === "cabin" || picture === "storm") return <Cabin storm={picture === "storm"} />;
  return (
    <div className="flight-picture" data-picture={picture} aria-hidden>
      <img className="flight-painting" src={golf} alt="" />
      <img className="flight-plane" src={plane} alt="" />
      <Goats count={6} />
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

/** Five in the morning: a dark room, a window with the moon, and a phone that lights up. */
const Bedroom = () => (
  <svg
    className="flight-picture"
    data-picture="bedroom"
    viewBox="0 0 1536 768"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden
  >
    <rect width="1536" height="768" className="night-wall" />
    <g className="night-window">
      <rect x="560" y="80" width="420" height="330" />
      <circle cx="860" cy="170" r="42" className="night-moon" />
      <path
        d="M560 410 V330 h50 v-60 h70 v90 h60 v-130 h40 v130 h70 v-50 h60 v80 h70 z"
        className="night-city"
      />
      <path d="M770 80 V410 M560 245 H980" className="night-frame" />
    </g>
    <path d="M0 768 V560 q300 -70 700 -20 t836 10 V768 z" className="night-bed" />
    <path d="M0 768 V640 q420 -60 820 0 t716 0 V768 z" className="night-blanket" />
    <circle cx="1250" cy="470" r="150" className="night-glow" />
    <rect x="1130" y="500" width="250" height="160" className="night-table" />
    <rect x="1215" y="462" width="70" height="38" rx="6" className="night-phone" />
  </svg>
);

/** The airport of Capital before sunrise, with the goats in line at the stairs. */
const Airfield = () => (
  <div className="flight-picture" data-picture="airfield" aria-hidden>
    <svg viewBox="0 0 1536 768" preserveAspectRatio="xMidYMid slice">
      <rect width="1536" height="768" className="dawn-sky" />
      <path d="M0 470 q260 -46 520 -14 t560 -10 t456 6 V560 H0 z" className="dawn-hills" />
      <rect y="380" width="1536" height="70" className="dawn-light" />
      <path d="M90 520 V380 h270 v-34 h170 v174 z" className="dawn-house" />
      <path d="M1290 520 V250 h-34 l14 -64 h102 l14 64 h-34 V520 z" className="dawn-house" />
      <path d="M1268 200 h106" className="dawn-lamp" />
      <path
        d="M130 424 h40 M210 424 h40 M290 424 h40 M390 392 h30 M450 392 h30"
        className="dawn-lamp"
      />
      <rect y="512" width="1536" height="256" className="dawn-field" />
      <path d="M0 700 H1536" className="dawn-line" />
    </svg>
    <img className="flight-plane" src={plane} alt="" />
    <Goats count={5} />
  </div>
);

/** The inside of the post plane: windows with the sky going by, sacks of post, and the goats. */
const Cabin = ({ storm }: { storm: boolean }) => (
  <div className="flight-picture" data-picture={storm ? "storm" : "cabin"} aria-hidden>
    <div className="cabin">
      <svg viewBox="0 0 1536 768" preserveAspectRatio="xMidYMid slice">
        <rect width="1536" height="768" className="cabin-wall" />
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M${i * 192} 0 q-26 380 0 768`} className="cabin-rib" />
        ))}
        {[190, 574, 958, 1342].map((x, i) => (
          <g key={x}>
            <clipPath id={`window-${i}`}>
              <circle cx={x} cy="230" r="92" />
            </clipPath>
            <circle cx={x} cy="230" r="112" className="cabin-ring" />
            <g clipPath={`url(#window-${i})`}>
              <rect x={x - 100} y="130" width="200" height="200" className="cabin-sky" />
              <g className="cabin-clouds">
                {[-300, -60, 180, 420].map((dx) => (
                  <path
                    key={dx}
                    d={`M${x + dx} 262 q8 -34 42 -28 q18 -34 52 -14 q36 -6 38 42 z`}
                    className="cabin-cloud"
                  />
                ))}
              </g>
              <path d={`M${x - 20} 130 l-26 86 h34 l-30 114`} className="cabin-bolt" />
            </g>
            <path d={`M${x - 62} 190 q22 -34 62 -38`} className="cabin-shine" />
          </g>
        ))}
        <rect y="590" width="1536" height="178" className="cabin-floor" />
        <path d="M0 590 H1536 M0 650 H1536 M0 710 H1536" className="cabin-plank" />
        <g className="cabin-sacks">
          <path d="M60 640 q-22 -130 40 -170 l-14 -26 h72 l-14 26 q66 40 44 170 z" />
          <path d="M1330 650 q-24 -140 44 -184 l-16 -28 h78 l-16 28 q70 44 48 184 z" />
        </g>
        <path d="M80 540 h96 M80 566 h70 M1356 560 h100 M1356 588 h74" className="cabin-label" />
      </svg>
      <Goats count={5} />
      <img className="cabin-hay" src={hay} alt="" />
      <img className="cabin-case" src={suitcase} alt="" />
    </div>
  </div>
);
