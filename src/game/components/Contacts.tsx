import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Heart, MessageSquare, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { firstName, money } from "../economy";
import {
  aMeal,
  atVenue,
  contacts,
  isLive,
  isStaff,
  likesPlace,
  mealName,
  mealTitle,
  outingNow,
  placesFor,
  timesFor,
  whenText,
  type Outing,
  type Time,
} from "../invites";
import { clock } from "../planner";
import { blocks, hospitalityCost } from "../rules";
import { useGame } from "../store";
import { useUi } from "../ui";
import { VenuePicture } from "./Meal";
import { Portrait } from "./Portrait";
import { Refusal } from "./Refusal";
import { WaitingBadge } from "./WaitingBadge";
import { Texts } from "./team/Texts";
import { useSecretary } from "./team/use-team";
import "./outings.css";

const SECRETARY = "secretary";

/** Everybody the player can call or text, with their faces. `open` is whose page is shown. */
export function Contacts({
  open,
  onOpen,
}: {
  open: string | null;
  onOpen: (id: string | null) => void;
}) {
  const g = useGame();
  const secretary = useSecretary();
  if (open)
    return (
      <div className="contact-page">
        <Button size="sm" variant="outline" onClick={() => onOpen(null)}>
          <ArrowLeft className="size-4" /> All contacts
        </Button>
        {open === SECRETARY ? <Texts /> : <Contact key={open} id={open} />}
      </div>
    );
  const people = contacts(g);
  const news = (id: string) => g.outings.filter((o) => o.guest === id && o.news).length;
  const group = (title: string, staff: boolean) => {
    const list = people
      .filter((c) => isStaff(c.id) === staff)
      .sort((a, b) => news(b.id) - news(a.id));
    if (!list.length) return null;
    return (
      <section aria-label={title}>
        <h3 className="contact-group">{title}</h3>
        <ul className="staff-list">
          {list.map((c) => (
            <li key={c.id}>
              <button type="button" className="staff-row" onClick={() => onOpen(c.id)}>
                <span aria-hidden>
                  <Portrait portrait={c.portrait} size={44} />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block">{c.name}</strong>
                  <span className="block text-sm">{lineOf(g, c.id) ?? c.role}</span>
                </span>
                <WaitingBadge urgent={0} unread={news(c.id)} label={`${news(c.id)} new`} />
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  };
  const unread = g.texts.length - g.textsRead;
  return (
    <div>
      <p className="text-sm">Call or text somebody to ask them out for a coffee or a meal.</p>
      {secretary && (g.team || g.texts.length > 0) && (
        <button
          type="button"
          className="staff-row contact-secretary"
          onClick={() => onOpen(SECRETARY)}
        >
          <span aria-hidden>
            <Portrait portrait={secretary.person.portrait} size={44} />
          </span>
          <span className="min-w-0 flex-1">
            <strong className="block">{secretary.person.name}</strong>
            <span className="block truncate text-sm">
              {g.texts.at(-1)?.text ?? "Your secretary"}
            </span>
          </span>
          <WaitingBadge urgent={0} unread={unread} label={`${unread} new`} />
        </button>
      )}
      {group("Your team", true)}
      {group("People you have met", false)}
    </div>
  );
}

/** What is arranged with this person, in one line. */
function lineOf(g: ReturnType<typeof useGame.getState>, guest: string): string | undefined {
  const o = g.outings.filter((x) => x.guest === guest && (isLive(x) || x.news)).at(-1);
  if (!o) return undefined;
  const when = whenText(g, o.day, o.block);
  const meal = mealName(o.block);
  if (o.state === "agreed") return `${meal[0]!.toUpperCase()}${meal.slice(1)} ${when}`;
  if (o.state === "asked") return "No answer yet";
  if (o.state === "offer") return `Suggests ${meal} ${when}`;
  return o.reply;
}

function Contact({ id }: { id: string }) {
  const g = useGame();
  const person = contacts(g).find((c) => c.id === id);
  const { readReplies } = g;
  const news = g.outings.some((o) => o.guest === id && o.news);
  useEffect(() => {
    if (news) readReplies(id);
  }, [id, news, readReplies]);
  if (!person) return null;
  const thread = g.outings.filter((o) => o.guest === id).slice(-3);
  const live = thread.some(isLive);
  return (
    <section aria-label={person.name}>
      <header className="contact-head">
        <Portrait portrait={person.portrait} size={64} />
        <div className="min-w-0">
          <h3>{person.name}</h3>
          <p>{person.role}</p>
        </div>
      </header>
      {thread.length > 0 && (
        <ol className="contact-thread" aria-live="polite">
          {thread.map((o) => (
            <Exchange key={o.id} o={o} />
          ))}
        </ol>
      )}
      <details open={!live} className="contact-ask">
        <summary>{live ? "Ask for another day" : `Invite ${firstName(id)}`}</summary>
        <InviteForm key={g.outings.length} guest={id} />
      </details>
    </section>
  );
}

/** One question and its answer, as on a telephone. */
function Exchange({ o }: { o: Outing }) {
  const g = useGame();
  const name = firstName(o.guest);
  const asked = o.first ?? o;
  const now = outingNow(g)?.id === o.id;
  const where = (x: { day: number; block: number; venue: string }) =>
    `${aMeal(x.block)} ${whenText(g, x.day, x.block)}, ${atVenue(x.venue)}`;
  const STATE: Partial<Record<Outing["state"], string>> = {
    asked: `${name} answers when the next part of the day begins.`,
    agreed: now ? `${name} is waiting for you there now.` : "It is in your calendar.",
    done: "You were there.",
    off: "It did not happen.",
    missed: "You did not go.",
  };
  return (
    <li>
      <p className="bubble" data-mine>
        {o.by === "call" ? <Phone aria-label="Call" /> : <MessageSquare aria-label="Text" />}
        <span>{where(asked).replace(/^./, (c) => c.toUpperCase())}?</span>
      </p>
      {o.reply &&
        (o.state === "silent" ? (
          <p className="contact-note">{o.reply}</p>
        ) : (
          <p className="bubble">
            <span>{o.reply}</span>
          </p>
        ))}
      {STATE[o.state] && <p className="contact-note">{STATE[o.state]}</p>}
      {(o.state === "offer" || o.state === "agreed") && (
        <div className="contact-buttons">
          {o.state === "offer" && (
            <Button className="retro-button" onClick={() => g.acceptOffer(o.id)}>
              Good. {where(o).replace(/^./, (c) => c.toUpperCase())}
            </Button>
          )}
          {now && (
            <Button className="retro-button" onClick={() => useUi.getState().sitDown(o.id)}>
              {mealTitle(o)}
            </Button>
          )}
          <Button variant="outline" onClick={() => g.cancelOuting(o.id)}>
            {o.state === "offer" ? "No, thank you" : "Call it off"}
          </Button>
        </div>
      )}
    </li>
  );
}

const same = (a: Time | undefined, b: Time) => a?.day === b.day && a.block === b.block;

/** When, where, and how to ask. */
export function InviteForm({ guest }: { guest: string }) {
  const g = useGame();
  const name = firstName(guest);
  const times = timesFor(g, guest, "call");
  const open = times.filter((t) => !t.problem);
  const [time, setTime] = useState<Time | undefined>(
    () => open.find((t) => t.block === 1 || t.block === 3) ?? open[0],
  );
  const [picked, setVenue] = useState("");
  const [notice, setNotice] = useState("");
  const places = useMemo(
    () =>
      time
        ? placesFor(guest, time.block).sort(
            (a, b) =>
              Number(likesPlace(guest, b)) - Number(likesPlace(guest, a)) || a.cost - b.cost,
          )
        : [],
    [guest, time],
  );
  if (!open.length || !time)
    return (
      <p className="contact-note">
        There is no time left today or tomorrow that suits both of you.
      </p>
    );
  const venue = places.find((v) => v.id === picked) ?? places[0]!;
  const isNow = time.day === g.day && time.block === g.block;
  const ask = (by: "call" | "text") => {
    const { day, block } = time;
    if (!g.invite({ guest, venue: venue.id, day, block, by }))
      setNotice(useGame.getState().planError);
  };
  return (
    <div className="invite-form">
      <div role="group" aria-label="When?">
        <h4>When?</h4>
        {[g.day, g.day + 1].map((day) => {
          const list = times.filter((t) => t.day === day);
          if (!list.length) return null;
          const label = day === g.day ? "Today" : "Tomorrow";
          return (
            <div key={day} className="invite-day">
              <span aria-hidden>{label}</span>
              {[0, 1, 2, 3].map((block) => {
                const t = list.find((x) => x.block === block);
                if (!t) return <span key={block} aria-hidden />;
                return (
                  <button
                    key={block}
                    type="button"
                    className="invite-chip"
                    data-meal={mealName(block)}
                    aria-pressed={same(time, t)}
                    aria-label={`${label}, ${mealName(block)}, ${clock(blocks()[block]!.time)}${t.problem ? `. ${t.problem}` : ""}`}
                    data-off={!!t.problem}
                    onClick={() => {
                      setNotice(t.problem ?? "");
                      if (!t.problem) setTime(t);
                    }}
                  >
                    <strong>{mealName(block)}</strong>
                    <span>{clock(blocks()[block]!.time)}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
      <div role="group" aria-label="Where?">
        <h4>Where?</h4>
        <div className="invite-places">
          {places.map((v) => (
            <button
              key={v.id}
              type="button"
              className="invite-place"
              aria-pressed={v === venue}
              onClick={() => setVenue(v.id)}
            >
              <span className="invite-picture" aria-hidden>
                <VenuePicture id={v.id} />
              </span>
              <span className="invite-place-text">
                <strong>{v.name}</strong>
                <span>
                  {money(hospitalityCost(v.id, 1, time.block))} for two
                  {v.guests === "staff" ? ", no taxi" : ""}
                </span>
                {likesPlace(guest, v) && (
                  <span className="invite-likes">
                    <Heart className="size-4" aria-hidden /> {name} likes this
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>
      </div>
      {notice && <Refusal>{notice}</Refusal>}
      <div className="contact-buttons">
        <Button className="retro-button" onClick={() => ask("call")}>
          <Phone className="size-4" /> Call {name}
        </Button>
        <Button
          className="retro-button"
          variant="outline"
          disabled={isNow}
          onClick={() => ask("text")}
        >
          <MessageSquare className="size-4" /> Text {name}
        </Button>
      </div>
      <p className="contact-note">
        {isNow
          ? "That is now, so you have to call."
          : "On the phone you get an answer now, if somebody picks up. A text is always read, but the answer comes when the next part of the day begins."}
      </p>
    </div>
  );
}
