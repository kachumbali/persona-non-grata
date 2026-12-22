import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import city from "@/assets/port-hesperia.jpg";
import { Button } from "@/components/ui/button";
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
import { agendaItems, describeCommitment } from "../agenda";
import { playerTime, playerCapacity } from "../economy";
import { visibleInvitations } from "../calendar";
import { closedText, nowPhrase, peopleAt } from "../presence";
import { TRAVEL_DP, useGame } from "../store";
import { useUi } from "../ui";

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

export function CityMap({ onEnter }: { onEnter: () => void }) {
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
  const left =
    playerCapacity(g.character, g.energy, g.composure, g.alcohol, g.hangover).total -
    g.pending.reduce((n, p) => n + playerTime(p), 0);
  const invitations = visibleInvitations(g.day, g.block, g.storyOutcomes);
  const leads = locationStories(
    g.day,
    g.completedEvents,
    g.storyOutcomes,
    campaign().events,
    g.storyFlags,
    g.storyFlagDays,
  );
  const committed = g.pending.find(
    (p) => p.eventId && activeChapter().invitations.some((i) => i.id === p.eventId),
  );
  const described = committed && describeCommitment(committed, activeChapter());
  const next = described
    ? { what: described.what, where: described.where ?? "BlockBerry", day: g.day, block: g.block }
    : agendaItems(g, activeChapter()).find((item) => item.urgent);
  const dest = campaign().locations.find((l) => l.id === target);
  // Travel is immediate: the player arrives in the current block.
  const whoIsIn = (id: string) => {
    const names = peopleAt(id, g.block).map((c) => c.name);
    return names.length ? `in: ${names.join(", ")}` : closedText(id, g.block);
  };
  const travel = () => {
    if (!target) return;
    if (g.move(target, taxiLesson)) {
      setTarget(null);
      setError("");
    } else setError(useGame.getState().planError || "You cannot travel now.");
  };
  return (
    <section className="embassy-window bg-card" aria-label="Town map">
      <div className="retro-titlebar justify-between">
        <h2>{activeChapter().manifest.city}</h2>
        <span className="font-mono">
          {left} DP left this block
          {next &&
            ` · Next: ${next.what}, ${next.where}, Day ${next.day} ${blocks()[next.block]?.name}`}
        </span>
      </div>
      <div className="relative">
        <img
          src={city}
          width={1536}
          height={768}
          alt={`Painted map of ${activeChapter().manifest.city}`}
          className="block aspect-[2/1] w-full object-cover"
        />
        {campaign().locations.map((l) => {
          const spot = SPOTS[l.id];
          if (!spot) return null;
          const here = g.location === l.id;
          const lead = leads.find((item) => item.location === l.id);
          const invitation = invitations.find((item) => item.location === l.id);
          return (
            <button
              key={l.id}
              type="button"
              onClick={() => (here ? onEnter() : (setError(""), setTarget(l.id)))}
              className="map-spot"
              data-here={here}
              style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
              aria-label={`${here ? `Enter ${l.name} (you are here)` : `Travel to ${l.name}`} · ${whoIsIn(l.id)}${invitation ? ` · invitation Day ${invitation.day} ${blocks()[invitation.block]?.name}` : ""}${lead ? ` · story lead: ${lead.title}` : ""}`}
            >
              {here && <MapPin className="map-pin size-9" aria-hidden />}
              <span className="map-label">
                {l.name}
                {here ? " · YOU ARE HERE" : ""}
                {invitation ? ` · invitation D${invitation.day}` : ""}
                {lead ? " · lead" : ""}
              </span>
            </button>
          );
        })}
      </div>
      <div className="map-destinations" aria-label="Destinations">
        {campaign().locations.map((location) => {
          const here = g.location === location.id;
          const invitation = invitations.find((item) => item.location === location.id);
          const lead = leads.find((item) => item.location === location.id);
          return (
            <Button
              key={location.id}
              type="button"
              variant="outline"
              className="h-auto min-h-10 justify-start whitespace-normal text-left"
              onClick={() => (here ? onEnter() : (setError(""), setTarget(location.id)))}
            >
              <span>
                {here ? "Enter" : "Travel to"} {location.name}
                {here ? " · you are here" : ""}
                {invitation
                  ? ` · invitation Day ${invitation.day} ${blocks()[invitation.block]?.name}`
                  : ""}
                {lead ? " · story lead" : ""}
                <span className="block text-xs text-muted-foreground">{whoIsIn(location.id)}</span>
              </span>
            </Button>
          );
        })}
      </div>
      <div className="space-y-1 px-3 py-2 text-sm text-muted-foreground">
        <p>
          Your embassy holds the office and secure fax; the ministry, residences, clubs and agencies
          hold the people who can make the Minister’s visit happen.
        </p>
        <p>
          Enter where you are, or travel elsewhere for {TRAVEL_DP} DP. Invitations and story leads
          appear beside the relevant places.
        </p>
      </div>
      <AlertDialog open={!!target} onOpenChange={(o) => !o && setTarget(null)}>
        <AlertDialogContent className="retro-builder">
          <AlertDialogHeader>
            <AlertDialogTitle>Travel to {dest?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {dest?.description} The trip costs {TRAVEL_DP} DP. You have {left} DP left this block.
              {target && (
                <span className="mt-2 block text-foreground">
                  You arrive {nowPhrase(g.block)}.{" "}
                  {peopleAt(target, g.block).length
                    ? `In then: ${peopleAt(target, g.block)
                        .map((c) => c.name)
                        .join(", ")}.`
                    : `Nobody is in: ${closedText(target, g.block)}.`}
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={taxiLesson}
              onChange={(event) => setTaxiLesson(event.target.checked)}
            />{" "}
            Practise Ombrazian in the fixer’s taxi · no extra DP
          </label>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Stay here</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                travel();
              }}
            >
              Travel · {TRAVEL_DP} DP
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
