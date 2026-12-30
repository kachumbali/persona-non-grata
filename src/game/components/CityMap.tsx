import { Refusal } from "./Refusal";
import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import city from "@/assets/port-hesperia.jpg";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { blocks, campaign, locationStories } from "../rules";
import { activeChapter } from "../chapters";
import { firstName } from "../economy";
import { waitingItems } from "../inbox";
import { dpLeft, openCalls } from "../next-actions";
import { visibleInvitations } from "../calendar";
import { closedText, nowPhrase } from "../presence";
import { TRAVEL_DP, useGame } from "../store";
import { peopleHere } from "../team";
import { useUi } from "../ui";
import { TickBox } from "./TickBox";
import { Portrait } from "./Portrait";
import { Scene, SceneMark } from "./Scene";
import { WaitingBadge } from "./WaitingBadge";
import { JobsOnMap } from "./team/JobSigns";
import { MealOnMap } from "./Meal";
import { outingNow, venueOf } from "../invites";

// Hotspot positions (% of the painting) for each campaign location.
export const SPOTS: Record<string, { x: number; y: number }> = {
  embassy: { x: 16, y: 34 },
  ministry: { x: 39, y: 20 },
  un: { x: 68, y: 26 },
  eu: { x: 89, y: 32 },
  golf: { x: 85, y: 10 },
  pressclub: { x: 66, y: 80 },
  bar: { x: 92, y: 82 },
};

export function CityMap({ onEnter, onCall }: { onEnter: () => void; onCall?: () => void }) {
  const g = useGame();
  const [target, setTarget] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [taxiLesson, setTaxiLesson] = useState(false);
  const request = useUi((u) => u.request);
  useEffect(() => {
    if (request?.target !== "travel" || !request.id) return;
    setError("");
    if (request.id !== g.location) setTarget(request.id);
    useUi.getState().clear();
  }, [request, g.location]);
  const left = dpLeft(g);
  const peopleAt = (location: string) => peopleHere({ ...g, location });
  const invitations = visibleInvitations(g.day, g.block, g.storyOutcomes);
  const leads = locationStories(
    g.day,
    g.completedEvents,
    g.storyOutcomes,
    campaign().events,
    g.storyFlags,
    g.storyFlagDays,
  );
  const dest = campaign().locations.find((l) => l.id === target);
  // Travel is immediate: the player arrives in the current block.
  const whoIsIn = (id: string) => {
    const names = peopleAt(id).map((c) => c.name);
    return names.length ? `in: ${names.join(", ")}` : closedText(id, g.block);
  };
  const travel = () => {
    if (!target) return;
    if (g.move(target, taxiLesson)) {
      setTarget(null);
      setError("");
    } else setError(useGame.getState().planError || "You cannot travel now.");
  };
  const calls = openCalls(g, activeChapter());
  const waiting = waitingItems(g, activeChapter());
  const office = activeChapter().manifest.officeLocation;
  const spots = campaign().locations.flatMap((l) => {
    const spot = SPOTS[l.id];
    if (!spot) return [];
    const here = g.location === l.id;
    const lead = leads.find((item) => item.location === l.id);
    const invitation = invitations.find((item) => item.location === l.id);
    // Whoever calls stands for the place they call from.
    const call = calls.find(
      (item) => campaign().characters.find((c) => c.id === item.npc)?.location === l.id,
    );
    const urgent = l.id === office ? waiting.fax.urgent.length + waiting.pc.urgent.length : 0;
    const unread = l.id === office ? waiting.fax.unread.length + waiting.pc.unread.length : 0;
    return [{ l, spot, here, lead, invitation, call, urgent, unread }];
  });
  const marked = spots.filter((s) => s.lead || s.call || s.urgent || s.unread);
  // A guest who waits at a table is what the player came out for.
  const table = outingNow(g);
  const meal = table && venueOf(table.venue)?.view?.x;
  return (
    <section className="contents" aria-label="Town map">
      <h2 className="sr-only">{activeChapter().manifest.city}</h2>
      <Scene
        view="city"
        focus={
          meal ??
          ((SPOTS[g.location]?.x ?? 50) + (marked[0]?.spot.x ?? SPOTS[g.location]?.x ?? 50)) / 2
        }
        marks={[...marked.map((s) => s.spot.x), ...(meal === undefined ? [] : [meal])]}
        picture={
          <img
            src={city}
            width={1536}
            height={768}
            alt={`Painted map of ${activeChapter().manifest.city}`}
          />
        }
      >
        {spots.map(({ l, spot, here, lead, invitation, call, urgent, unread }) => (
          <div
            key={l.id}
            className="map-spot"
            data-here={here}
            data-closed={!peopleAt(l.id).length}
            style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
          >
            {call ? (
              <button
                type="button"
                className="scene-mark-button"
                aria-label={`Answer: ${call.title}`}
                onClick={onCall}
              >
                <SceneMark kind="urgent" />
              </button>
            ) : urgent || unread ? (
              <WaitingBadge
                urgent={urgent}
                unread={unread}
                label={`${urgent || unread} waiting at the embassy`}
              />
            ) : (
              lead && <SceneMark kind="new" />
            )}
            <button
              type="button"
              className="map-label"
              onClick={() => (here ? onEnter() : (setError(""), setTarget(l.id)))}
              aria-label={`${here ? `Enter ${l.name} (you are here)` : `Travel to ${l.name}`} · ${whoIsIn(l.id)}${invitation ? ` · invitation Day ${invitation.day} ${blocks()[invitation.block]?.name}` : ""}${lead ? ` · story lead: ${lead.title}` : ""}`}
            >
              {here && <MapPin className="inline size-4" aria-hidden />}
              {l.name}
              {invitation && <span className="map-invitation">Day {invitation.day}</span>}
            </button>
          </div>
        ))}
        <JobsOnMap spots={SPOTS} />
        <MealOnMap />
      </Scene>
      <AlertDialog open={!!target} onOpenChange={(o) => !o && setTarget(null)}>
        <AlertDialogContent className="retro-builder">
          <AlertDialogHeader>
            <AlertDialogTitle>Travel to {dest?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {dest?.description}
              {target && (
                <span className="mt-2 block text-foreground">
                  You arrive {nowPhrase(g.block)}.{" "}
                  {peopleAt(target).length ? (
                    <span className="sr-only">
                      In then:{" "}
                      {peopleAt(target)
                        .map((c) => c.name)
                        .join(", ")}
                      .
                    </span>
                  ) : (
                    `Nobody is in: ${closedText(target, g.block)}.`
                  )}
                </span>
              )}
            </AlertDialogDescription>
            {target && (
              <div className="flex flex-wrap gap-2" aria-hidden>
                {peopleAt(target).map((c) => (
                  <span key={c.id} className="text-center font-mono text-sm">
                    <Portrait portrait={c.portrait} size={48} />
                    {firstName(c.id)}
                  </span>
                ))}
              </div>
            )}
          </AlertDialogHeader>
          <TickBox
            checked={taxiLesson}
            onChange={setTaxiLesson}
            note="It costs no extra Diplo-Points."
          >
            Practise Ombrazian with the taxi driver
          </TickBox>
          {error && <Refusal>{error}</Refusal>}
          <AlertDialogFooter>
            <AlertDialogCancel>Stay here</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                travel();
              }}
            >
              Travel · {TRAVEL_DP} DP of {left}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
