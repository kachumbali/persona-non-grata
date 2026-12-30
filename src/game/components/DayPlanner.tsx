import { useEffect, useRef, useState } from "react";
import {
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Mail,
  MessageCircle,
  Phone,
  Plane,
  Plus,
  TramFront,
  User,
  Users,
  Utensils,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { activeChapter } from "../chapters";
import { firstName, playerCapacity, playerTime } from "../economy";
import type { ActionTarget } from "../next-actions";
import { CATEGORIES, clock, plannerEntries, type Category, type Entry } from "../planner";
import { blocks, campaign, lastDay, locationStories } from "../rules";
import { useGame } from "../store";
import { useUi } from "../ui";
import { InvitationReply } from "./InvitationReply";
import { LanguageExam } from "./LanguageExam";
import { OwnTime } from "./OwnTime";
import { Portrait } from "./Portrait";
import "./planner.css";

const ICONS: Record<Category, LucideIcon> = {
  visit: Plane,
  team: Users,
  meal: Utensils,
  invitation: Phone,
  mail: Mail,
  talk: MessageCircle,
  travel: TramFront,
  own: User,
};
const LEADS_TO: Partial<Record<ActionTarget["kind"], string>> = {
  meal: "Go there",
  invite: "Open the contact",
  demarches: "Open the démarche",
  tasks: "Open the visit plan",
  event: "Answer now",
  fax: "Read the faxes",
  pc: "Read the letters",
  "phone-mail": "Read the letters",
};
const ORDER = { past: 0, planned: 1, fixed: 2, open: 3 };
const NEW = "new";

/** The calendar of the workstation and of the phone: a day with its hours, or all days at once. */
export function DayPlanner() {
  const g = useGame();
  const [day, setDay] = useState(g.day);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    setDay(g.day);
    setOpen(null);
  }, [g.day, g.block]);
  const entries = plannerEntries(g, activeChapter());
  const show = (to: number) => {
    setDay(Math.max(1, Math.min(lastDay(), to)));
    setAll(false);
    setOpen(null);
  };
  const entry = entries.find((e) => e.id === open);
  return (
    <section className="cal" aria-label="Calendar">
      <div className="cal-title">
        <CalendarDays className="size-5" aria-hidden />
        <h2>Calendrier 2000</h2>
        <span>{all ? `${lastDay()} days` : `Day ${day}`}</span>
      </div>
      <div className="cal-tools">
        <Button
          className="retro-button cal-new"
          aria-pressed={open === NEW}
          onClick={() => {
            show(g.day);
            setOpen(open === NEW ? null : NEW);
          }}
        >
          <Plus className="size-5" /> New
        </Button>
        <Button
          variant="outline"
          className="retro-button"
          aria-label="The day before"
          disabled={all || day === 1}
          onClick={() => show(day - 1)}
        >
          <ChevronLeft className="size-5" />
        </Button>
        <Button variant="outline" className="retro-button" onClick={() => show(g.day)}>
          Today
        </Button>
        <Button
          variant="outline"
          className="retro-button"
          aria-label="The day after"
          disabled={all || day === lastDay()}
          onClick={() => show(day + 1)}
        >
          <ChevronRight className="size-5" />
        </Button>
        <Button
          variant="outline"
          className="retro-button cal-toggle"
          aria-pressed={all}
          onClick={() => {
            setAll(!all);
            setOpen(null);
          }}
        >
          {lastDay()} days
        </Button>
      </div>
      {all ? (
        <AllDays entries={entries} onDay={show} />
      ) : (
        <div className="cal-body">
          <Day
            day={day}
            entries={entries.filter((e) => e.day === day)}
            open={open}
            onOpen={(id) => setOpen(id === open ? null : id)}
          />
          <div className="cal-side">
            {(entry || open === NEW) && (
              <Details
                key={open}
                entry={entry}
                onClose={() => setOpen(null)}
                onDone={(id) => setOpen(`plan-${g.day}-${g.block}-${id}`)}
              />
            )}
            {!entry && open !== NEW && <Leads />}
          </div>
        </div>
      )}
    </section>
  );
}

function Day({
  day,
  entries,
  open,
  onOpen,
}: {
  day: number;
  entries: Entry[];
  open: string | null;
  onOpen: (id: string) => void;
}) {
  const g = useGame();
  const team = entries.some((e) => e.column === "team");
  const total = playerCapacity(g.character, g.energy, g.composure, g.alcohol, g.hangover).total;
  const left = total - g.pending.reduce((n, p) => n + playerTime(p), 0);
  const past = day < g.day;
  return (
    <section
      className="cal-day"
      aria-label={`Day ${day} of ${lastDay()}`}
      data-team={team}
      data-past={past}
    >
      <div className="cal-head" aria-hidden>
        <span />
        <strong>{day === g.day ? "You, today" : "You"}</strong>
        {team && <strong>Your team</strong>}
      </div>
      {blocks().map((block, i) => {
        const now = day === g.day && i === g.block;
        const gone = past || (day === g.day && i < g.block);
        const here = entries
          .filter((e) => e.block === i)
          .sort((a, b) => ORDER[a.state] - ORDER[b.state]);
        const column = (which: Entry["column"]) =>
          here
            .filter((e) => e.column === which)
            .map((e) => (
              <EntryBox key={e.id} entry={e} open={open === e.id} onOpen={() => onOpen(e.id)} />
            ));
        return (
          <div
            key={block.name}
            role="group"
            aria-label={`${block.name}, ${clock(block.time)}${now ? ", now" : ""}`}
            className="cal-slot"
            data-now={now}
            data-gone={gone}
          >
            <div className="cal-hour" aria-hidden>
              <strong>
                {Math.floor(block.time / 60)}
                <sup>{String(block.time % 60).padStart(2, "0")}</sup>
              </strong>
              <span>{block.name}</span>
            </div>
            <div className="cal-cell">
              {column("you")}
              {now && left > 0 && (
                <button type="button" className="cal-free" onClick={() => onOpen(NEW)}>
                  <span aria-hidden className="cal-gems">
                    {Array.from({ length: left }, (_, n) => (
                      <span key={n} className="hud-gem" data-on />
                    ))}
                  </span>
                  {left} DP free
                </button>
              )}
            </div>
            {team && <div className="cal-cell">{column("team")}</div>}
          </div>
        );
      })}
    </section>
  );
}

const faceFor = (id: string | undefined) => campaign().characters.find((c) => c.id === id);

function EntryBox({ entry, open, onOpen }: { entry: Entry; open: boolean; onOpen: () => void }) {
  const Icon = ICONS[entry.cat];
  const face = faceFor(entry.face);
  return (
    <button
      type="button"
      className="cal-entry"
      data-cat={entry.cat}
      data-state={entry.state}
      aria-pressed={open}
      style={{ minHeight: Math.max(1, Math.min(4, entry.dp)) * 26 + 18 }}
      onClick={onOpen}
    >
      {face ? (
        <span aria-hidden className="cal-face">
          <Portrait portrait={face.portrait} size={27} />
        </span>
      ) : (
        <Icon className="size-5 shrink-0" aria-hidden />
      )}
      <span className="min-w-0">
        <strong>{entry.title}</strong>
        {entry.where && <span className="cal-where">{entry.where}</span>}
        {entry.dp > 0 && <span className="cal-dp">{entry.dp} DP</span>}
      </span>
    </button>
  );
}

function Details({
  entry,
  onClose,
  onDone,
}: {
  entry: Entry | undefined;
  onClose: () => void;
  onDone: (id: string) => void;
}) {
  const g = useGame();
  const box = useRef<HTMLDivElement>(null);
  // In braces: newer browsers return a promise here, and an effect must not.
  useEffect(() => {
    box.current?.scrollIntoView?.({ block: "nearest" });
  }, []);
  const block = entry && blocks()[entry.block];
  const face = faceFor(entry?.face);
  const now = entry?.day === g.day && entry.block === g.block;
  return (
    <div
      ref={box}
      className="cal-details"
      data-cat={entry?.cat ?? "own"}
      role="region"
      aria-label={entry?.title ?? "Something new"}
    >
      <div className="cal-details-title">
        <h3>{entry?.title ?? `New, ${blocks()[g.block]!.name.toLowerCase()}`}</h3>
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label="Close"
          onClick={onClose}
        >
          <X className="size-5" />
        </Button>
      </div>
      {entry && block ? (
        <>
          <div className="flex gap-3">
            {face && <Portrait portrait={face.portrait} size={54} />}
            <p>
              <span className="cal-swatch" data-cat={entry.cat} aria-hidden />{" "}
              {CATEGORIES[entry.cat]}
              <br />
              Day {entry.day}, {block.name.toLowerCase()}, {clock(block.time)}
              {entry.where && (
                <>
                  <br />
                  {entry.where}
                </>
              )}
              {entry.dp > 0 && (
                <>
                  <br />
                  {entry.dp} DP{" "}
                  {entry.column === "team" && entry.face
                    ? `of ${firstName(entry.face)}’s time`
                    : "of your time"}
                </>
              )}
            </p>
          </div>
          {entry.note && <p className="font-bold">{entry.note}</p>}
          {entry.invitation && <InvitationReply id={entry.invitation} />}
          {entry.id === "language-exam" && now && <LanguageExam />}
          {entry.target && (
            <Button
              className="retro-button cal-act"
              onClick={() => useUi.getState().goTo(entry.target!)}
            >
              {LEADS_TO[entry.target.kind] ?? "Open"}
            </Button>
          )}
          {entry.removable && (
            <Button
              variant="outline"
              className="retro-button cal-act"
              onClick={() => {
                g.removeDecision(entry.removable!);
                onClose();
              }}
            >
              Take it out
            </Button>
          )}
        </>
      ) : (
        <OwnTime onDone={onDone} />
      )}
    </div>
  );
}

/** People who want to see the player, at no fixed time: the list beside the hours. */
function Leads() {
  const g = useGame();
  const leads = locationStories(
    g.day,
    g.completedEvents,
    g.storyOutcomes,
    campaign().events,
    g.storyFlags,
    g.storyFlagDays,
  ).filter(
    (lead) =>
      (lead.id !== "fuel-quay" || g.storyFlags.includes("fuel-lead")) &&
      !g.pending.some((p) => p.eventId === lead.id),
  );
  return (
    <div className="cal-tasks">
      <h3>
        <Building2 className="inline size-4" aria-hidden /> Any time
      </h3>
      {leads.length ? (
        <ul>
          {leads.map((lead) => {
            const here = lead.location === g.location;
            const place = campaign().locations.find((l) => l.id === lead.location)?.name;
            return (
              <li key={lead.id}>
                <button
                  type="button"
                  onClick={() =>
                    useUi
                      .getState()
                      .goTo(here ? { kind: "place" } : { kind: "travel", location: lead.location! })
                  }
                >
                  <strong>{lead.title}</strong>
                  <span>
                    {place}
                    {here ? ", where you are" : ""}
                    {lead.expiresDay ? `, until Day ${lead.expiresDay}` : ""}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p>Nobody else is waiting to see you.</p>
      )}
    </div>
  );
}

/** All days of the posting, five in a row like a working week. */
function AllDays({ entries, onDay }: { entries: Entry[]; onDay: (day: number) => void }) {
  const g = useGame();
  return (
    <section className="cal-all" aria-label={`All ${lastDay()} days`}>
      {Array.from({ length: lastDay() }, (_, i) => i + 1).map((day) => {
        const list = entries
          .filter((e) => e.day === day)
          .sort((a, b) => a.block - b.block || ORDER[a.state] - ORDER[b.state]);
        return (
          <button
            key={day}
            type="button"
            data-now={day === g.day}
            data-past={day < g.day}
            aria-label={`Day ${day}, ${day === g.day ? "today, " : ""}${list.length} ${list.length === 1 ? "entry" : "entries"}`}
            onClick={() => onDay(day)}
          >
            <span className="cal-number">{day}</span>
            {list.slice(0, 4).map((e) => (
              <span key={e.id} className="cal-bar" data-cat={e.cat}>
                {e.title}
              </span>
            ))}
            {list.length > 4 && <span className="cal-more">+{list.length - 4}</span>}
          </button>
        );
      })}
    </section>
  );
}
