import { memo, useEffect } from "react";
import { player, type TrackId } from "../../music";
import type { Phase } from "../../dispatch/rules";
import { dispatchPack, useDispatch } from "../../dispatch/store";
import type { DispatchPack } from "../../dispatch/types";
import { Portrait } from "../Portrait";
import { End } from "./End";
import { Evening } from "./Evening";
import { Fax } from "./Fax";
import type { View } from "./Frame";
import { Paper } from "./Paper";
import { pictureOf } from "./pictures";
import { SceneView } from "./SceneView";
import { Hello, Who } from "./Start";
import { Town } from "./Town";
import { You } from "./You";

const SCREENS: Record<Phase, (view: View) => React.ReactNode> = {
  who: Who,
  hello: Hello,
  paper: Paper,
  fax: Fax,
  town: Town,
  you: You,
  steps: SceneView,
  evening: Evening,
  talk: SceneView,
  visit: SceneView,
  end: End,
};

const MUSIC: Record<Phase, TrackId> = {
  who: "title",
  hello: "office",
  paper: "office",
  fax: "office",
  town: "city",
  you: "city",
  steps: "outside",
  evening: "evening",
  talk: "evening",
  visit: "outside",
  end: "evening",
};

/** "Send people to jobs": the whole new form of the game, from choosing a face to the verdict. */
export function DispatchGame({ onMenu }: { onMenu: () => void }) {
  const pack = dispatchPack();
  const game = useDispatch((s) => s.game);
  useEffect(() => player.want(MUSIC[game.phase]), [game.phase]);
  const Screen = SCREENS[game.phase];
  return (
    <>
      <Screen pack={pack} game={game} onMenu={onMenu} />
      <Preload pack={pack} />
    </>
  );
}

/** Loads every painting and every face before it is needed, so that no scene opens empty. */
const Preload = memo(function Preload({ pack }: { pack: DispatchPack }) {
  return (
    <div hidden>
      {[...new Set(Object.values(pack.places).map(pictureOf))].map((src) => (
        <img key={src} src={src} alt="" />
      ))}
      {Object.values(pack.people).map(({ portrait }) => (
        <Portrait key={portrait} portrait={portrait} />
      ))}
    </div>
  );
});
