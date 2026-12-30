import { useEffect, useRef, useState } from "react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { activeChapter } from "../chapters";
import { firstName, money } from "../economy";
import {
  cannotGo,
  isLive,
  mealTitle,
  outingNow,
  outingTime,
  tableScene,
  venueOf,
  type Outing,
  type TableScene,
} from "../invites";
import { campaign, hospitalityCost } from "../rules";
import { mealProblem, useGame } from "../store";
import { useUi } from "../ui";
import { Portrait } from "./Portrait";
import { Refusal } from "./Refusal";
import { TickBox } from "./TickBox";
import { PlacePicture } from "./team/PlacePicture";
import { Sheet } from "./team/Sheet";
import "./team/dispatch.css";
import "./outings.css";

export const VenuePicture = ({ id }: { id: string }) => {
  const venue = venueOf(id);
  return venue ? <PlacePicture place={{ name: venue.name, ...venue.view }} /> : null;
};

/** An arranged meal: first the way there, then the table. */
export function Meal() {
  const table = useUi((u) => u.table);
  const outing = useGame((s) => s.outings.find((o) => o.id === table));
  const close = () => useUi.getState().sitDown(null);
  const gone = !outing || (!isLive(outing) && outing.state !== "done");
  useEffect(() => {
    if (table !== null && gone) useUi.getState().sitDown(null);
  }, [table, gone]);
  return outing && !gone ? <Arranged key={outing.id} outing={outing} onClose={close} /> : null;
}

function Arranged({ outing, onClose }: { outing: Outing; onClose: () => void }) {
  const g = useGame();
  const [drinks, setDrinks] = useState(false);
  const [scene, setScene] = useState<TableScene | null>(null);
  if (scene) return <AtTable outing={outing} scene={scene} drinks={drinks} onClose={onClose} />;
  const venue = venueOf(outing.venue)!;
  const kitchen = venue.guests === "staff";
  const problem = mealProblem(g, outing);
  const back = kitchen && !!cannotGo(g, outing) && g.location !== "embassy";
  const time = outingTime(g, outing.venue);
  return (
    <Sheet onClose={onClose}>
      <div className="dp-strip meal-strip" aria-hidden>
        <VenuePicture id={outing.venue} />
        <span className="dp-place">{venue.name}</span>
      </div>
      <DialogTitle className="dp-title">{mealTitle(outing)}</DialogTitle>
      <DialogDescription className="dp-text text-foreground">
        {venue.description} {firstName(outing.guest)} is waiting for you.
      </DialogDescription>
      <ul className="job-facts">
        <li>
          <strong>Your time:</strong>{" "}
          {time > 1
            ? "1 DP for the taxi there and back, 1 DP at the table"
            : kitchen
              ? "1 DP at the table. The kitchen is down the stairs"
              : "1 DP at the table. You are here already"}
        </li>
        <li>
          <strong>The bill for two:</strong> {money(hospitalityCost(venue.id, 1, outing.block))}
        </li>
      </ul>
      {!kitchen && (
        <TickBox
          checked={drinks}
          onChange={setDrinks}
          note="It can cost you a Diplo-Point in the next part of the day."
        >
          Have a glass of wine
        </TickBox>
      )}
      {problem && <Refusal>{problem}</Refusal>}
      <div className="job-buttons">
        {back ? (
          <button
            type="button"
            className="retro-button dp-primary"
            onClick={() => {
              onClose();
              useUi.getState().open("travel", activeChapter().manifest.officeLocation);
            }}
          >
            Go back to the embassy
          </button>
        ) : (
          <button
            type="button"
            className="retro-button dp-primary"
            disabled={!!problem}
            onClick={() => setScene(tableScene(g, outing.guest, outing.venue, outing.block))}
          >
            {time > 1 ? "Take a taxi there" : kitchen ? "Go to the kitchen" : "Sit down"} · {time}{" "}
            DP
          </button>
        )}
        <button
          type="button"
          className="retro-button dp-small-button"
          onClick={() => {
            g.cancelOuting(outing.id);
            onClose();
          }}
        >
          Call it off
        </button>
      </div>
    </Sheet>
  );
}

function AtTable({
  outing,
  scene,
  drinks,
  onClose,
}: {
  outing: Outing;
  scene: TableScene;
  drinks: boolean;
  onClose: () => void;
}) {
  const { character, goOut, planError } = useGame();
  const [said, setSaid] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const guest = campaign().characters.find((c) => c.id === outing.guest)!;
  const choice = scene.choices.find((c) => c.id === said);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus({ preventScroll: true }), [said]);
  const answer = (id: string) => {
    if (goOut(outing.id, id, drinks)) setSaid(id);
    else setFailed(true);
  };
  return (
    <section className="team-scene" role="dialog" aria-modal="true" aria-label={scene.title}>
      <div className="dp-tale" data-evening={outing.block === 3}>
        <VenuePicture id={outing.venue} />
        <div className="dp-tale-front">
          <div className="dp-people">
            <figure className="dp-person">
              <span className="dp-face" aria-hidden>
                <Portrait portrait={character?.portrait ?? ""} size={144} />
              </span>
              <figcaption>You</figcaption>
            </figure>
            <figure className="dp-person" data-side="right">
              <span className="dp-face" aria-hidden>
                <Portrait portrait={guest.portrait} size={144} />
              </span>
              <figcaption>{firstName(guest.id)}</figcaption>
            </figure>
          </div>
          <div className="dp-card">
            <p className="dp-where">{venueOf(outing.venue)?.name}</p>
            <h2 className="dp-title">{scene.title}</h2>
            {choice && (
              <p className="dp-picked">
                <span>You:</span> {choice.label}
              </p>
            )}
            <div className="dp-lines" aria-live="polite">
              {choice ? (
                <p>{choice.result}</p>
              ) : (
                <>
                  {scene.context && <p>{scene.context}</p>}
                  <p>{scene.scene ? `“${scene.text}”` : scene.text}</p>
                </>
              )}
            </div>
            {failed && !choice && <Refusal>{planError}</Refusal>}
            {choice ? (
              <button
                ref={first}
                type="button"
                className="retro-button dp-primary team-next"
                onClick={onClose}
              >
                {outing.block === 3 ? "Go home" : "Go back to work"}
              </button>
            ) : (
              <div className="dp-answers">
                {scene.choices.map((c, i) => (
                  <button
                    key={c.id}
                    ref={i === 0 ? first : undefined}
                    type="button"
                    className="retro-button dp-answer"
                    onClick={() => answer(c.id)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Whoever waits for the player now, as a face at the place on the town map. */
export function MealOnMap() {
  const outing = useGame(outingNow);
  const view = outing && venueOf(outing.venue)?.view;
  const guest = outing && campaign().characters.find((c) => c.id === outing.guest);
  if (!outing || !view || !guest) return null;
  return (
    <div className="map-jobs map-meal" style={{ left: `${view.x}%`, top: `${view.y}%` }}>
      <button
        type="button"
        className="meal-sign"
        aria-label={mealTitle(outing)}
        onClick={() => useUi.getState().sitDown(outing.id)}
      >
        <span className="job-face" aria-hidden>
          <Portrait portrait={guest.portrait} size={36} />
        </span>
        <span aria-hidden>{firstName(guest.id)} waits</span>
      </button>
    </div>
  );
}
