import { useEffect, useState } from "react";
import { Monitor, Printer, DoorOpen } from "lucide-react";
import office from "@/assets/scenes/embassy-office.jpg";
import bar from "@/assets/scenes/quiet-amendment.png";
import ministry from "@/assets/scenes/foreign-ministry.png";
import pressclub from "@/assets/scenes/press-club.png";
import unHouse from "@/assets/scenes/un-house.png";
import eu from "@/assets/scenes/eu-delegation.png";
import golf from "@/assets/scenes/golf-club.png";
import city from "@/assets/port-hesperia.jpg";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { campaign, locationStories } from "../rules";
import { useGame } from "../store";
import { SPOTS } from "./CityMap";
import { Conversation } from "./Conversation";
import { LocationLead } from "./LocationLead";
import { GoodwillDashboard } from "./GoodwillDashboard";
import { Mailbox } from "./Mailbox";
import { PeopleHere } from "./PeopleHere";
import { PlanningDesk } from "./PlanningDesk";
import { Agenda } from "./Agenda";
import { DemarcheBoard } from "./DemarcheBoard";
import { Portrait } from "./Portrait";
import { Scene, SceneMark } from "./Scene";
import { activeChapter } from "../chapters";
import { doneTopics, pickTopic } from "../dialogues";
import { firstName } from "../economy";
import { nowPhrase, peopleAt } from "../presence";
import { badgeLabel, waitingItems } from "../inbox";
import { useUi } from "../ui";
import { WaitingBadge } from "./WaitingBadge";

type Win = null | "pc" | "fax" | "appointment";

/** The waiting count, inside a device's hotspot label: "PC · 1", "Secure fax · 2". */
function HotspotCount({
  device,
  waiting,
}: {
  device: "pc" | "fax";
  waiting: ReturnType<typeof waitingItems>;
}) {
  const { urgent, unread } = waiting[device];
  return (
    <WaitingBadge
      urgent={urgent.length}
      unread={unread.length}
      label={badgeLabel(device, urgent.length, unread.length)}
    />
  );
}
const PICTURES: Record<string, { src: string; alt: string }> = {
  embassy: { src: office, alt: "Painted embassy office" },
  bar: { src: bar, alt: "The Quiet Amendment, a discreet port-city bar" },
  ministry: { src: ministry, alt: "The Foreign Ministry's protocol office" },
  pressclub: {
    src: pressclub,
    alt: "The Press Correspondents Club, with its news board and interview table",
  },
  un: { src: unHouse, alt: "UN House development coordination room" },
  eu: { src: eu, alt: "EU Delegation coordination meeting room" },
  golf: { src: golf, alt: "The Precedence Golf Club terrace" },
};
/** Where people stand, in percent of the painting's width, for one person up to five. */
const PLACES = [[50], [40, 60], [32, 50, 68], [27, 43, 59, 75], [22, 36, 50, 64, 78]];
const PC_TABS = [
  ["mail", "Courrielleur 98"],
  ["tasks", "Staff & diary"],
  ["agenda", "Agenda"],
  ["watch", "Mission Watch"],
  ["demarches", "Démarches"],
] as const;

export function PlaceScene({ onLeave }: { onLeave: () => void }) {
  const g = useGame();
  const [win, setWin] = useState<Win>(null);
  const [tab, setTab] = useState<(typeof PC_TABS)[number][0]>("mail");
  const request = useUi((u) => u.request);
  const waiting = waitingItems(g, activeChapter());
  const show = (w: Win) => {
    if (w === "pc" || w === "fax") g.markFirstHour(w);
    setWin(w);
  };
  useEffect(() => {
    if (request?.target === "pc" || request?.target === "fax") {
      if (request.target === "pc") setTab("mail");
      g.markFirstHour(request.target);
      setWin(request.target);
      useUi.getState().clear();
    }
    if (request?.target === "tasks" || request?.target === "demarches") {
      // Away from the office both live in the Appointments window.
      if (g.location === "embassy") {
        setTab(request.target);
        g.markFirstHour("pc");
        setWin("pc");
      } else setWin("appointment");
      useUi.getState().clear();
    }
  }, [request]); // eslint-disable-line react-hooks/exhaustive-deps
  const place = campaign().locations.find((l) => l.id === g.location) ?? campaign().locations[0];
  const atEmbassy = g.location === "embassy";
  const people = peopleAt(g.location, g.block);
  const spot = SPOTS[g.location] ?? { x: 50, y: 50 };
  const placeLeads = locationStories(
    g.day,
    g.completedEvents,
    g.storyOutcomes,
    campaign().events as import("../rules").StoryEvent[],
    g.storyFlags,
    g.storyFlagDays,
  ).filter(
    (lead) =>
      lead.location === g.location &&
      (lead.id !== "fuel-quay" || g.storyFlags.includes("fuel-lead")),
  );
  const done = doneTopics(g);
  const markFor = (id: string): "new" | "talk" | undefined => {
    if (g.pending.some((p) => p.dialogueTopic?.startsWith(`${id}:`))) return undefined;
    if (placeLeads.some((lead) => lead.npc === id && !g.pending.some((p) => p.eventId === lead.id)))
      return "new";
    return pickTopic(id, g.day, g.block, done) ? "talk" : undefined;
  };
  // In the room stand those with something to say first; everybody else is behind the head count.
  const RANK = { new: 0, talk: 1, none: 2 };
  const standing = people
    .map((person) => ({ person, mark: markFor(person.id) }))
    .sort((a, b) => RANK[a.mark ?? "none"] - RANK[b.mark ?? "none"])
    .slice(0, PLACES.length);
  const faxWaits = atEmbassy && waiting.fax.urgent.length + waiting.fax.unread.length > 0;
  const marked = [
    ...(faxWaits ? [74] : []),
    ...standing.flatMap(({ mark }, i) =>
      mark === "new" ? [PLACES[standing.length - 1]![i]!] : [],
    ),
  ];
  return (
    <section className="contents" aria-label={place?.name}>
      <h2 className="sr-only">{atEmbassy ? "Embassy · Your office" : place?.name}</h2>
      <Scene
        view={g.location}
        focus={marked[0] ?? 50}
        marks={marked}
        picture={
          PICTURES[g.location] ? (
            <img
              src={PICTURES[g.location]!.src}
              width={1536}
              height={768}
              alt={PICTURES[g.location]!.alt}
            />
          ) : (
            <div
              role="img"
              aria-label={`Painted view of ${place?.name}`}
              className="size-full"
              style={{
                backgroundImage: `url(${city})`,
                backgroundSize: "300%",
                backgroundPosition: `${spot.x}% ${spot.y}%`,
              }}
            />
          )
        }
      >
        {atEmbassy && (
          <>
            <button
              type="button"
              className="scene-hotspot scene-device"
              style={{ left: "3%", top: "42%", width: "12%", height: "22%" }}
              onClick={() => show("pc")}
              aria-label="Use your PC"
            >
              <span className="map-label">
                <Monitor className="inline size-4" /> PC
                <HotspotCount device="pc" waiting={waiting} />
              </span>
            </button>
            <button
              type="button"
              className="scene-hotspot scene-device"
              style={{ left: "69%", top: "38%", width: "10%", height: "16%" }}
              onClick={() => show("fax")}
              aria-label="Read the secure fax"
            >
              <span className="map-label">
                <Printer className="inline size-4" /> Secure fax
                <HotspotCount device="fax" waiting={waiting} />
              </span>
            </button>
          </>
        )}
        {!atEmbassy && (
          <button
            type="button"
            className="scene-hotspot scene-appointment"
            style={{ left: "2%", top: "24%", width: "13%", height: "12%" }}
            onClick={() => setWin("appointment")}
            aria-label={`Plan an appointment: ${place?.work}`}
          >
            <span className="map-label">Appointments</span>
          </button>
        )}
        {(g.location === "embassy" ||
          g.location === "bar" ||
          g.location === "ministry" ||
          g.location === "pressclub" ||
          g.location === "un" ||
          g.location === "eu") && <LocationLead />}
        <button
          type="button"
          className="scene-hotspot scene-town"
          style={{ right: "1%", top: "24%", width: "8%", height: "50%" }}
          onClick={onLeave}
          aria-label="Leave to the town map"
        >
          <span className="map-label">
            <DoorOpen className="inline size-4" /> Town
          </span>
        </button>
        {standing.map(({ person, mark }, i) => (
          <button
            key={person.id}
            type="button"
            className="scene-person"
            style={{ left: `${PLACES[standing.length - 1]![i]}%`, bottom: i % 2 ? "3%" : "7%" }}
            onClick={() => g.selectNpc(person.id)}
            aria-label={`Talk to ${person.name}`}
          >
            {mark && <SceneMark kind={mark} />}
            <Portrait portrait={person.portrait} size={84} />
            <span className="map-label">{firstName(person.id)}</span>
          </button>
        ))}
        {!people.length && <p className="scene-empty">Nobody is here {nowPhrase(g.block)}.</p>}
      </Scene>
      <PeopleHere business={placeLeads} />
      <Conversation />

      <Dialog open={win === "pc"} onOpenChange={(o) => !o && setWin(null)}>
        <DialogContent className="xp-window text-card-foreground max-h-[92vh] max-w-[calc(100vw-1rem)] overflow-y-auto p-0 sm:max-w-6xl">
          <DialogTitle className="xp-titlebar pr-10">
            Bellaluxe Diplomatic Workstation — Fenêtre 2000
          </DialogTitle>
          <div className="flex min-w-0 flex-wrap gap-1 border-b border-border bg-muted px-2 pt-2">
            {PC_TABS.map(([id, label]) => (
              <Button
                key={id}
                size="sm"
                variant={tab === id ? "secondary" : "ghost"}
                aria-pressed={tab === id}
                className="retro-button"
                onClick={() => setTab(id)}
              >
                {label}
                {id === "mail" && (
                  <WaitingBadge
                    className="ml-1"
                    urgent={waiting.pc.urgent.length}
                    unread={waiting.pc.unread.length}
                    label={badgeLabel("pc", waiting.pc.urgent.length, waiting.pc.unread.length)}
                  />
                )}
              </Button>
            ))}
          </div>
          {tab === "mail" && <Mailbox channel="mail" />}
          {tab === "tasks" && <PlanningDesk />}
          {tab === "agenda" && <Agenda />}
          {tab === "watch" && <GoodwillDashboard />}
          {tab === "demarches" && <DemarcheBoard />}
        </DialogContent>
      </Dialog>
      <Dialog open={win === "appointment"} onOpenChange={(o) => !o && setWin(null)}>
        <DialogContent className="xp-window text-card-foreground max-h-[92vh] max-w-[calc(100vw-1rem)] overflow-y-auto p-0 sm:max-w-6xl">
          <DialogTitle className="xp-titlebar">Appointments · {place?.name}</DialogTitle>
          <PlanningDesk />
          <DemarcheBoard />
        </DialogContent>
      </Dialog>
      <Dialog open={win === "fax"} onOpenChange={(o) => !o && setWin(null)}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto bg-card p-0 text-card-foreground">
          <DialogTitle className="retro-titlebar">
            SECURE FAX · Capital → {activeChapter().manifest.city}
          </DialogTitle>
          <Mailbox channel="fax" />
        </DialogContent>
      </Dialog>
    </section>
  );
}
