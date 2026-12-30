import { Refusal } from "./Refusal";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Mail, Smartphone, Trash2, X } from "lucide-react";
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
import { blocks, lastDay } from "../rules";
import { recapOf } from "../recap";
import { promotionText, ceilings, scarredBy } from "../crisis";
import { dueInvitations } from "../calendar";
import { availableFunds, money, playerTime, playerCapacity } from "../economy";
import { useGame } from "../store";
import { Mailbox } from "./Mailbox";
import { DayPlanner } from "./DayPlanner";
import { PostingBriefing } from "./PostingBriefing";
import { CommitmentLine } from "./Commitment";
import { agendaItems } from "../agenda";
import { badgeLabel, ignoredAtBlockEnd, waitingItems, countNoun, type Device } from "../inbox";
import { useUi } from "../ui";
import { WaitingBadge } from "./WaitingBadge";
import { MusicToggle } from "./MusicToggle";
import { StaffButton } from "./StaffPoints";
import { VisitPanel } from "./VisitPanel";
import { SecretaryNote } from "./team/Secretary";
import { useSceneOpen } from "./team/use-team";
import { Contacts } from "./Contacts";
import { faxes, openJobs, teamPack } from "../team";
import { activeChapter } from "../chapters";

const DEVICE_NAMES: Record<Device, string> = {
  fax: "Secure fax",
  pc: "PC mail",
  blackberry: "BlockBerry mail",
};

function Orb({
  label,
  value,
  kind,
  ceiling,
  causes,
}: {
  label: string;
  value: number;
  kind: "hq" | "host";
  /** The highest this meter can still reach, and the crises that lowered it. */
  ceiling: number;
  causes: string[];
}) {
  // A change is shown for a moment beside the meter it moved.
  const shown = useRef(value);
  const [change, setChange] = useState(0);
  useEffect(() => {
    const moved = value - shown.current;
    shown.current = value;
    if (!moved) return;
    setChange(moved);
    const timer = window.setTimeout(() => setChange(0), 4000);
    return () => window.clearTimeout(timer);
  }, [value]);
  const capped = ceiling < 100 ? `Cannot rise above ${ceiling}: ${causes.join(", ")}` : "";
  return (
    <div
      className="hud-orb-wrap"
      title={`${label} goodwill ${value}/100${capped ? `. ${capped}` : ""}`}
    >
      <div className="hud-orb" data-kind={kind} data-low={value <= 25}>
        <div className="hud-orb-fill" style={{ height: `${Math.max(0, Math.min(100, value))}%` }} />
        {capped && (
          <span
            className="hud-orb-notch"
            role="img"
            aria-label={capped}
            title={capped}
            style={{ bottom: `${ceiling}%` }}
          />
        )}
        <span className="hud-orb-value">{value}</span>
      </div>
      <span className="hud-label">{label}</span>
      {change !== 0 && (
        <span className="hud-change" data-good={change > 0} aria-hidden>
          {change > 0 ? "+" : "−"}
          {Math.abs(change)}
        </span>
      )}
    </div>
  );
}

/** Diablo-style bottom resource bar with the BlockBerry built in: DP, money, goodwill, phone and End block. */
export function BlackBerry({ onOpenPress }: { onOpenPress?: () => void }) {
  const g = useGame();
  const [up, setUp] = useState(false);
  const [tab, setTab] = useState<"status" | "mail" | "calendar" | "contacts">("status");
  const [contact, setContact] = useState<string | null>(null);
  const [briefingOpen, setBriefingOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const urgent = agendaItems(g, activeChapter()).filter(
    (i) => i.urgent && i.day === g.day && i.block === g.block,
  );
  const waiting = waitingItems(g, activeChapter());
  const ignored = ignoredAtBlockEnd(waiting);
  const away = g.location !== "embassy";
  // What the phone can show: its own mail, and (away from the office) a reminder about the fax.
  const phoneUrgent = waiting.blackberry.urgent.length + (away ? waiting.fax.urgent.length : 0);
  const phoneUnread = waiting.blackberry.unread.length + (away ? waiting.fax.unread.length : 0);
  const phoneLabel = badgeLabel("blackberry", phoneUrgent, phoneUnread);
  const faxAway = away && waiting.fax.urgent.length + waiting.fax.unread.length > 0;
  const request = useUi((u) => u.request);
  const endBlock = () => {
    g.advance();
    setUp(true);
    setTab("status");
  };
  const scene = useSceneOpen();
  const newTexts = g.texts.length - g.textsRead;
  const answers = g.outings.filter((o) => o.news).length;
  const pack = g.team ? teamPack() : null;
  // Jobs that nobody can do any more after this part of the day.
  const lost = pack
    ? openJobs(pack, g.team!, g.block).filter((job) => !job.who && job.until === g.block)
    : [];
  const papers =
    pack && g.block === blocks().length - 1 ? faxes(pack, g.team!).filter((f) => f.open) : [];
  const requestEnd = () => {
    if (urgent.length || ignored.length || lost.length || papers.length) setConfirmEnd(true);
    else endBlock();
  };
  const leaving = useUi((u) => u.follow !== null || u.table !== null);
  useEffect(() => {
    if (leaving) setUp(false);
  }, [leaving]);
  useEffect(() => {
    if (request?.target === "invite") {
      setUp(true);
      setTab("contacts");
      setContact(request.id ?? null);
      useUi.getState().clear();
    }
    if (request?.target === "end-block") {
      useUi.getState().clear();
      requestEnd();
    }
    if (request?.target === "phone-mail" || request?.target === "phone-diary") {
      setUp(true);
      setTab(request.target === "phone-mail" ? "mail" : "calendar");
      setBriefingOpen(false);
      useUi.getState().clear();
    }
  }, [request]); // eslint-disable-line react-hooks/exhaustive-deps
  const recap = recapOf(g.report, g.goodwillHistory);
  const caps = ceilings(g.storyFlags);
  const capacity = playerCapacity(g.character, g.energy, g.composure, g.alcohol, g.hangover);
  const used = g.pending.reduce((n, p) => n + playerTime(p), 0);
  const left = Math.max(0, capacity.total - used);
  const block = blocks()[g.block] ?? blocks()[0];
  const due = dueInvitations(g.day, g.block, g.storyOutcomes).some(
    (invitation) => !g.pending.some((p) => p.eventId === invitation.id),
  );
  return (
    <>
      {up && !scene && (
        <section
          className="bb-popup"
          data-mail={tab === "mail" || tab === "contacts" || tab === "calendar"}
          aria-label="BlockBerry"
        >
          <div className="mb-2 flex flex-wrap items-center gap-1 text-primary-foreground">
            <strong className="mr-auto hidden font-mono text-accent sm:block">BlockBerry</strong>
            <Button
              size="sm"
              className="px-2 sm:px-3"
              variant={tab === "status" ? "secondary" : "ghost"}
              onClick={() => setTab("status")}
            >
              Status
            </Button>
            <Button
              size="sm"
              className="px-2 sm:px-3"
              variant={tab === "calendar" ? "secondary" : "ghost"}
              onClick={() => setTab("calendar")}
            >
              Calendar
            </Button>
            <Button
              size="sm"
              className="px-2 sm:px-3"
              variant={tab === "mail" ? "secondary" : "ghost"}
              onClick={() => {
                setTab("mail");
                setBriefingOpen(false);
              }}
            >
              Mail
              <WaitingBadge
                className="ml-1"
                urgent={phoneUrgent}
                unread={phoneUnread}
                label={phoneLabel}
              />
            </Button>
            <Button
              size="sm"
              className="px-2 sm:px-3"
              variant={tab === "contacts" ? "secondary" : "ghost"}
              onClick={() => {
                setTab("contacts");
                setContact(null);
              }}
            >
              Contacts
              <WaitingBadge
                className="ml-1"
                urgent={0}
                unread={newTexts + answers}
                label={`${newTexts + answers} new`}
              />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="ml-auto size-7"
              aria-label="Put phone away"
              onClick={() => setUp(false)}
            >
              <X className="size-4" />
            </Button>
          </div>
          <div className="bb-screen">
            {tab !== "contacts" && <SecretaryNote screen="phone" />}
            {tab === "contacts" ? (
              <Contacts open={contact} onOpen={setContact} />
            ) : tab === "status" ? (
              <div className="space-y-2 text-sm">
                {(g.report.length > 0 || (g.block === 0 && g.day > 1)) && (
                  <section aria-label="What happened">
                    {g.block === 0 && g.day > 1 && (
                      <p className="font-bold">
                        Day {g.day} of {lastDay()}.{" "}
                        {g.day >= lastDay()
                          ? `${activeChapter().manifest.missionActor} arrives today.`
                          : `${lastDay() - g.day} ${lastDay() - g.day === 1 ? "day remains" : "days remain"}.`}
                      </p>
                    )}
                    <h3 className="text-base font-bold">What happened</h3>
                    {g.report.length === 0 && <p>Nothing that anyone wrote down.</p>}
                    {recap.changes.length > 0 && (
                      <ul aria-label="Goodwill changes">
                        {recap.changes.map((c, i) => (
                          <li key={i} className="border-b border-border py-1">
                            <strong className="font-mono">
                              {(
                                [
                                  ["HQ", c.before.confidence, c.after.confidence],
                                  ["Host", c.before.goodwill, c.after.goodwill],
                                ] as const
                              )
                                .filter(([, before, after]) => before !== after)
                                .map(
                                  ([who, before, after]) =>
                                    `${who} ${before} → ${after} (${after > before ? "+" : "−"}${Math.abs(after - before)})`,
                                )
                                .join(" · ")}
                            </strong>
                            <span className="block">
                              {c.text.startsWith(c.source) ? c.text : `${c.source}: ${c.text}`}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {recap.lines.length > 0 && (
                      <ul aria-label="Other news" className="mt-1">
                        {recap.lines.map((line, i) => (
                          <li key={i}>• {line}</li>
                        ))}
                      </ul>
                    )}
                  </section>
                )}
                {g.block === 0 && g.pressDay === g.day && onOpenPress && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onOpenPress();
                      setUp(false);
                    }}
                  >
                    Press review {g.pressRead ? "· read" : "· unread"}
                  </Button>
                )}
                {faxAway && (
                  <p>A fax from Capital is waiting. It can only be read at the embassy.</p>
                )}
                <div>
                  <strong>Committed this {block.name.toLowerCase()}</strong>
                  {g.pending.length === 0 && (
                    <p className="text-muted-foreground">Nothing planned. Idle time is noticed.</p>
                  )}
                  <ul>
                    {g.pending.map((p) => (
                      <li
                        key={p.id}
                        className="flex items-center justify-between gap-1 border-b border-border py-0.5"
                      >
                        <span>
                          <CommitmentLine decision={p} />
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-6"
                          aria-label={`Remove ${p.source}`}
                          onClick={() => g.removeDecision(p.id)}
                        >
                          <Trash2 className="size-3" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
                {g.planError && <Refusal>{g.planError}</Refusal>}
                <details>
                  <summary className="cursor-pointer font-bold">Your condition</summary>
                  <p className="font-mono">
                    HQ {g.meters.confidence} · Host {g.meters.goodwill} · Morale {g.meters.morale} ·
                    Sanity {g.meters.sanity}
                  </p>
                  <p className="font-mono">
                    Energy {g.energy} · Composure {g.composure} · Alcohol {g.alcohol} · Standing{" "}
                    {g.score}
                  </p>
                  <p className="text-xs">
                    DP this block: base 4
                    {capacity.factors.length
                      ? ` · ${capacity.factors.join(" · ")}`
                      : " · no modifiers"}{" "}
                    (min 2, max 5)
                  </p>
                  <p className="text-xs text-muted-foreground">
                    A promotion needs: {promotionText(g.meters)}. Energy, composure and alcohol
                    change how much DP you have for the current block.
                  </p>
                </details>
              </div>
            ) : tab === "calendar" ? (
              <DayPlanner />
            ) : briefingOpen ? (
              <div className="space-y-3">
                <Button size="sm" variant="outline" onClick={() => setBriefingOpen(false)}>
                  <ArrowLeft className="size-4" /> Back to inbox
                </Button>
                <PostingBriefing />
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Routine mail follows you on the BlockBerry; Capital’s secure fax stays at the
                  embassy. The original posting briefing remains here for reference.
                </p>
                <Button
                  variant="outline"
                  className="h-auto w-full justify-start whitespace-normal text-left"
                  onClick={() => setBriefingOpen(true)}
                >
                  <Mail className="size-4 shrink-0" />
                  <span>Posting briefing · Welcome to your posting</span>
                </Button>
                {faxAway && (
                  <p className="text-sm">
                    A fax from Capital is waiting. It can only be read at the embassy.
                  </p>
                )}
                {away ? (
                  <Mailbox channel="mail" singlePane />
                ) : (
                  <p className="text-sm">You're in the office. Use your PC for other mail.</p>
                )}
              </div>
            )}
          </div>
        </section>
      )}
      <AlertDialog open={confirmEnd} onOpenChange={setConfirmEnd}>
        <AlertDialogContent className="retro-builder max-h-[calc(100dvh-2rem)] w-[calc(100%-1rem)] overflow-y-auto bg-card text-card-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle>Still awaiting a response</AlertDialogTitle>
            <AlertDialogDescription>
              {urgent.length > 0 && "These appointments will go unanswered if you end the block. "}
              {lost.length > 0 && "Nobody goes to these jobs, and after this it is too late. "}
              {papers.length > 0 && "Capital wanted an answer to these faxes today. "}
              {ignored.length > 0 &&
                "Mail still unanswered will be marked ignored at the end of this block."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {urgent.length > 0 && (
            <ul aria-label="Unanswered appointments">
              {urgent.map((i) => (
                <li key={i.id}>
                  {i.what} · {i.where}
                </li>
              ))}
            </ul>
          )}
          {lost.length > 0 && (
            <ul aria-label="Jobs nobody goes to">
              {lost.map((job) => (
                <li key={job.id}>
                  <strong>{job.title}</strong> · {job.skip}
                </li>
              ))}
            </ul>
          )}
          {papers.length > 0 && (
            <ul aria-label="Faxes without an answer">
              {papers.map((fax) => (
                <li key={fax.index}>{fax.subject}</li>
              ))}
            </ul>
          )}
          {ignored.length > 0 && (
            <ul aria-label="Mail that will be marked ignored">
              {ignored.map(({ device, items }) => (
                <li key={device}>
                  <strong>
                    {DEVICE_NAMES[device]}: {countNoun(device, items.length)}
                  </strong>{" "}
                  · {items.map((m) => m.subject).join("; ")}
                </li>
              ))}
            </ul>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Go back</AlertDialogCancel>
            <AlertDialogAction onClick={endBlock}>End the block anyway</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <footer className="hud-bar" aria-label="Resources" inert={scene}>
        <Orb
          label="HQ"
          value={g.meters.confidence}
          kind="hq"
          ceiling={caps.confidence}
          causes={scarredBy("confidence", g.storyFlags)}
        />
        <div className="hud-center">
          <div
            className="hud-slot"
            role="group"
            tabIndex={0}
            title="Diplo-Points: your time in this block"
            aria-label={`${left} of ${capacity.total} Diplo-Points left`}
            aria-description="Diplo-Points: your time in this block"
          >
            {Array.from({ length: capacity.total }, (_, i) => (
              <span key={i} className="hud-gem" data-on={i < left} />
            ))}
          </div>
          <StaffButton />
          <div className="hud-slot">
            <span className="sr-only">Funds</span>
            <span className="font-mono text-lg">{money(availableFunds(g.economy, g.pending))}</span>
          </div>
          <div className="hud-slot">
            <span className="font-mono text-lg">
              Day {g.day} / {lastDay()}
              <span className="hidden sm:inline"> · {block.name}</span>
            </span>
          </div>
          <button
            type="button"
            className="hud-phone"
            onClick={() => setUp(!up)}
            aria-expanded={up}
            aria-label={[
              "BlockBerry phone",
              due ? "invitation awaiting a response" : "",
              phoneLabel,
              newTexts > 0 ? `${newTexts} new ${newTexts === 1 ? "text" : "texts"}` : "",
              answers > 0 ? `${answers} new ${answers === 1 ? "answer" : "answers"}` : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          >
            <Smartphone className="size-5" />
            <WaitingBadge
              urgent={phoneUrgent}
              unread={phoneUnread + newTexts + answers}
              label={phoneLabel}
            />
            <span className="bb-led" data-on={g.report.length > 0 || !!g.planError || due} />
          </button>
          <MusicToggle />
          <VisitPanel />
          <Button size="sm" className="retro-button" onClick={requestEnd}>
            End {block.name.toLowerCase()} <ArrowRight className="size-4" />
          </Button>
        </div>
        <Orb
          label="Host"
          value={g.meters.goodwill}
          kind="host"
          ceiling={caps.goodwill}
          causes={scarredBy("goodwill", g.storyFlags)}
        />
      </footer>
    </>
  );
}
