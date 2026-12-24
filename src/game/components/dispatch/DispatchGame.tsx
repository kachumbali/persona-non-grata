import { useEffect } from "react";
import { player, type TrackId } from "../../music";
import type { Phase } from "../../dispatch/rules";
import { dispatchPack, useDispatch } from "../../dispatch/store";
import { End } from "./End";
import { Evening } from "./Evening";
import type { View } from "./Frame";
import { Paper } from "./Paper";
import { pictureOf } from "./pictures";
import { SceneView } from "./SceneView";
import { Hello, Who } from "./Start";
import { Town } from "./Town";

const SCREENS: Record<Phase, (view: View) => React.ReactNode> = {
  who: Who,
  hello: Hello,
  paper: Paper,
  town: Town,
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
  town: "city",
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
  // The paintings are loaded before they are needed, so that a scene never opens empty.
  useEffect(() => {
    for (const src of new Set(Object.values(pack.places).map(pictureOf))) new Image().src = src;
  }, [pack]);
  const Screen = SCREENS[game.phase];
  return <Screen pack={pack} game={game} onMenu={onMenu} />;
}
