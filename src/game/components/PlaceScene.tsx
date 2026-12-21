import { useEffect, useRef, useState } from "react";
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
import { campaign, locationStories, pairKey } from "../rules";
import { useGame } from "../store";
import { SPOTS } from "./CityMap";
import { Conversation } from "./Conversation";
import { LocationLead } from "./LocationLead";
import { GoodwillDashboard } from "./GoodwillDashboard";
import { Mailbox } from "./Mailbox";
import { PlanningDesk } from "./PlanningDesk";
import { Agenda } from "./Agenda";
import { DemarcheBoard } from "./DemarcheBoard";
import { Portrait } from "./Portrait";
import { activeChapter } from "../chapters";
import { PLACE_BLOCKS } from "../chapters/types";
import { absentFrom, awayText, isPresent, nowPhrase, peopleAt } from "../presence";
import { relationshipState } from "../relationships";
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
      className="ml-1 align-middle"
      urgent={urgent.length}
      unread={unread.length}
      label={badgeLabel(device, urgent.length, unread.length)}
    />
  );
}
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
  const rosterRef = useRef<HTMLElement>(null);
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
  const atEu = g.location === "eu";
  const representation = activeChapter().euRepresentation;
  const people = peopleAt(g.location, g.block);
  const absent = absentFrom(g.location, g.block);
  const spot = SPOTS[g.location] ?? { x: 50, y: 50 };
  const atmosphere = place?.atmosphere?.[PLACE_BLOCKS[g.block] ?? "morning"];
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
  const openLeads = placeLeads.filter((lead) => isPresent(lead.npc, g.block));
  const waitingLeads = placeLeads.filter((lead) => !isPresent(lead.npc, g.block));
  const nameOf = (id: string) => campaign().characters.find((c) => c.id === id)?.name ?? id;
  return (
    <section className="embassy-window bg-card" aria-label={place?.name}>
      <div className="retro-titlebar justify-between">
        <h2>{atEmbassy ? "Embassy · Your office" : place?.name}</h2>
      </div>
      <div className="place-scene">
        {atEmbassy ? (
          <img
            src={office}
            width={1536}
            height={768}
            alt="Painted embassy office"
            className="block aspect-[2/1] w-full object-cover"
          />
        ) : g.location === "bar" ? (
          <img
            src={bar}
            width={1536}
            height={768}
            alt="The Quiet Amendment, a discreet port-city bar"
            className="block aspect-[2/1] w-full object-cover"
          />
        ) : g.location === "ministry" ? (
          <img
            src={ministry}
            width={1536}
            height={768}
            alt="The Foreign Ministry's protocol office"
            className="block aspect-[2/1] w-full object-cover"
          />
        ) : g.location === "pressclub" ? (
          <img
            src={pressclub}
            width={1536}
            height={768}
            alt="The Press Correspondents Club, with its news board and interview table"
            className="block aspect-[2/1] w-full object-cover"
          />
        ) : g.location === "un" ? (
          <img
            src={unHouse}
            width={1536}
            height={768}
            alt="UN House development coordination room"
            className="block aspect-[2/1] w-full object-cover"
          />
        ) : g.location === "eu" ? (
          <img
            src={eu}
            width={1536}
            height={768}
            alt="EU Delegation coordination meeting room"
            className="block aspect-[2/1] w-full object-cover"
          />
        ) : g.location === "golf" ? (
          <img
            src={golf}
            width={1536}
            height={768}
            alt="The Precedence Golf Club terrace"
            className="block aspect-[2/1] w-full object-cover"
          />
        ) : (
          <div
            role="img"
            aria-label={`Painted view of ${place?.name}`}
            className="aspect-[2/1] w-full"
            style={{
              backgroundImage: `url(${city})`,
              backgroundSize: "300%",
              backgroundPosition: `${spot.x}% ${spot.y}%`,
            }}
          />
        )}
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
            style={{ left: "2%", top: "5%", width: "13%", height: "12%" }}
            onClick={() => setWin("appointment")}
            aria-label={`Plan an appointment: ${place?.work}`}
          >
            <span className="map-label">Appointments</span>
          </button>
        )}
        {atEu && people.length > 0 && (
          <button
            type="button"
            className="scene-hotspot"
            style={{ left: "2%", top: "24%", width: "16%", height: "12%" }}
            onClick={() =>
              rosterRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })
            }
            aria-label="Show EU representatives"
          >
            <span className="map-label">People ({people.length})</span>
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
          style={{ right: "1%", top: "8%", width: "8%", height: "60%" }}
          onClick={onLeave}
          aria-label="Leave to the town map"
        >
          <span className="map-label">
            <DoorOpen className="inline size-4" /> Town
          </span>
        </button>
        {!atEu && (
          <div className="scene-people">
            {people.map((c) => (
              <button
                key={c.id}
                type="button"
                className="scene-person"
                data-active={g.selectedNpc === c.id}
                onClick={() => g.selectNpc(c.id)}
                aria-label={`Talk to ${c.name}`}
              >
                <Portrait portrait={c.portrait} size={56} />
                <span className="map-label">
                  {c.name.split(" ")[0]}{" "}
                  {relationshipState(g.colleagues[c.id]?.trust ?? 50) === "feud" ||
                  campaign().characters.some(
                    (other) =>
                      other.id !== c.id &&
                      relationshipState(g.relationships[pairKey(c.id, other.id)] ?? 50) === "feud",
                  )
                    ? "⚡"
                    : ""}
                  {(g.favours.owedToYou[c.id] ?? 0) > 0 ? " ↑" : ""}
                  {(g.favours.youOwe[c.id] ?? 0) > 0 ? " ↓" : ""}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      {atEu && people.length > 0 && (
        <section
          ref={rosterRef}
          className="border-b border-border p-3"
          aria-label="EU representatives present"
        >
          <h3 className="font-bold">At the EU Delegation</h3>
          <p className="mb-2 text-xs text-muted-foreground">
            Not every EU mission is resident here. Representation of an absent mission applies only
            where explicitly stated.
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {people.map((person) => (
              <button
                key={person.id}
                type="button"
                className="flex items-center gap-2 border border-border bg-muted p-2 text-left hover:bg-accent focus-visible:outline-2 focus-visible:outline-accent"
                aria-pressed={g.selectedNpc === person.id}
                onClick={() => g.selectNpc(person.id)}
              >
                <Portrait portrait={person.portrait} size={40} />
                <span>
                  <strong className="block text-sm">{person.name}</strong>
                  <span className="block text-xs">{representation[person.id] ?? person.role}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
      <div className="space-y-2 px-3 py-3 text-sm" aria-label="Location briefing">
        <p>{place?.description}</p>
        <p className="text-muted-foreground">
          {atEmbassy
            ? "The PC holds mail, staff assignments and mission planning; Capital’s secure fax is here too. Talking is free unless your reply commits to practical work."
            : `${place?.work}. Speak to people without spending DP unless you choose a practical commitment; use Appointments for meetings, coffee, meals and the hospitality budget.`}
        </p>
        {!atEmbassy && people.length > 0 && (
          <p className="text-muted-foreground">
            <strong className="text-foreground">Here now:</strong>{" "}
            {people.map((c) => `${c.name}, ${c.role}`).join("; ")}.
          </p>
        )}
        {!people.length && absent.length > 0 && (
          <p>
            <strong>Nobody is here {nowPhrase(g.block)}.</strong>
          </p>
        )}
        {absent.length > 0 && (
          <p className="text-muted-foreground">
            <strong className="text-foreground">Not here now:</strong>{" "}
            {absent.map((c) => `${c.name} (${awayText(c.id, g.block)})`).join("; ")}.
          </p>
        )}
        {openLeads.length > 0 && (
          <p>
            <strong>Open business:</strong> {openLeads.map((lead) => lead.title).join(" · ")}.
          </p>
        )}
        {waitingLeads.map((lead) => (
          <p key={lead.id}>
            <strong>{nameOf(lead.npc)}</strong> has business with you ({lead.title}):{" "}
            {awayText(lead.npc, g.block)}.
          </p>
        ))}
      </div>
      {atmosphere && <p className="px-3 pb-2 text-sm italic text-muted-foreground">{atmosphere}</p>}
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
