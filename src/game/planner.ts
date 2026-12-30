/** The calendar: everything that has a day and a part of the day, with its colour. Pure. */
import { agendaItems, describeCommitment } from "./agenda";
import type { ChapterPack } from "./chapters";
import { firstName, participantTime, playerTime } from "./economy";
import { mealName, outingTime, venueOf } from "./invites";
import type { ActionTarget } from "./next-actions";
import type { PendingDecision } from "./rules";
import type { GameState } from "./store";
import { ADVISER_DAY } from "./team";

/** 480 is “8:00”. */
export const clock = (minute: number): string =>
  `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, "0")}`;

export const CATEGORIES = {
  visit: "The Minister’s visit",
  team: "Team jobs",
  meal: "Coffee and meals",
  invitation: "Invitations and calls",
  mail: "Letters and deadlines",
  talk: "Conversations",
  travel: "On the way",
  own: "Your own time",
} as const;
export type Category = keyof typeof CATEGORIES;

export interface Entry {
  id: string;
  day: number;
  block: number;
  cat: Category;
  title: string;
  where?: string | undefined;
  /** More about it: what was chosen, or with whom. */
  note?: string | undefined;
  /** How many points it takes, of the player or of the colleague. */
  dp: number;
  /** `open`: it still waits for an answer or for somebody to do it. */
  state: "past" | "planned" | "fixed" | "open";
  column: "you" | "team";
  /** Whose face stands beside it. */
  face?: string | undefined;
  /** The decision that can still be taken back. */
  removable?: string | undefined;
  /** The invitation that can be answered here. */
  invitation?: string | undefined;
  /** Where to go for it. */
  target?: ActionTarget | undefined;
}

function category(p: PendingDecision, chapter: ChapterPack): Category {
  if (p.id.startsWith("travel-")) return "travel";
  if (p.job) return "team";
  if (p.kind === "social") return "meal";
  if (p.languageLesson || p.examAnswers || p.id === "rest") return "own";
  if (p.kind === "email") return "mail";
  if (p.kind === "dialogue") return "talk";
  if (p.kind === "event") return "invitation";
  if (chapter.demarches.instructions.some((d) => d.id === p.demarcheId)) return "mail";
  return "visit";
}

function planned(
  p: PendingDecision,
  day: number,
  block: number,
  now: boolean,
  chapter: ChapterPack,
): Entry {
  const own = playerTime(p);
  const worker = p.helper ?? p.worker;
  const team = !!worker && !own && (p.kind === "work" || !!p.job);
  const about = describeCommitment(p, chapter);
  const happened = p.done || p.outing !== undefined || p.id.startsWith("travel-");
  return {
    id: `plan-${day}-${block}-${p.id}`,
    day,
    block,
    cat: category(p, chapter),
    title: about.what,
    where: about.where,
    note: about.choice,
    dp: team ? (p.job ? 2 : participantTime(p, worker, block)) : own,
    state: now ? "planned" : "past",
    column: team ? "team" : "you",
    face: worker,
    ...(now && !happened ? { removable: p.id } : {}),
  };
}

export function plannerEntries(g: GameState, chapter: ChapterPack): Entry[] {
  const list: Entry[] = [];
  const add = (plans: Record<number, PendingDecision[]>, day: number) => {
    for (const [block, items] of Object.entries(plans))
      for (const p of items) list.push(planned(p, day, Number(block), false, chapter));
  };
  if (g.day > 1) add(g.yesterday, g.day - 1);
  add(
    Object.fromEntries(Object.entries(g.todayPlans).filter(([block]) => Number(block) < g.block)),
    g.day,
  );
  for (const p of g.pending) list.push(planned(p, g.day, g.block, true, chapter));

  for (const o of g.outings) {
    if (o.state !== "agreed" && o.state !== "offer" && o.state !== "asked") continue;
    const meal = mealName(o.block);
    const now = o.day === g.day && o.block === g.block;
    list.push({
      id: `meal-${o.id}`,
      day: o.day,
      block: o.block,
      cat: "meal",
      title: `${meal[0]!.toUpperCase()}${meal.slice(1)} with ${firstName(o.guest)}`,
      where: venueOf(o.venue)?.name,
      note:
        o.state === "offer"
          ? `${firstName(o.guest)} suggests this time`
          : o.state === "asked"
            ? "No answer yet"
            : undefined,
      dp: outingTime(g, o.venue),
      state: o.state === "agreed" ? "fixed" : "open",
      column: "you",
      face: o.guest,
      target:
        o.state === "agreed" && now
          ? { kind: "meal", outing: o.id }
          : { kind: "invite", guest: o.guest },
    });
  }

  let letters = 0;
  let faxes = 0;
  for (const item of agendaItems(g, chapter)) {
    const mail = chapter.emails.find((e) => e.id === item.id);
    if (mail) {
      if (mail.from.startsWith("Capital")) faxes++;
      else letters++;
      continue;
    }
    if (item.id.startsWith("outing-")) continue;
    const invitation = chapter.invitations.find((i) => i.id === item.id);
    const demarche = chapter.demarches.instructions.some((d) => d.id === item.id);
    const task = Object.keys(chapter.manifest.missionTasks).find((t) =>
      item.id.startsWith(`step-${t}-`),
    );
    const now = item.day === g.day && item.block === g.block;
    list.push({
      id: item.id,
      day: item.day,
      block: item.block,
      cat: demarche ? "mail" : task ? "visit" : item.id === "language-exam" ? "own" : "invitation",
      title: demarche ? `Last chance: ${item.what}` : item.what,
      where: item.where,
      dp: invitation?.choices.attend.timeCost ?? (item.id === "language-exam" ? 2 : 0),
      state: "open",
      column: "you",
      face: invitation?.contact,
      ...(invitation ? { invitation: invitation.id } : {}),
      target: demarche
        ? { kind: "demarches" }
        : task
          ? { kind: "tasks", task, worker: "self" }
          : now && !invitation && item.id !== "language-exam"
            ? { kind: "event" }
            : undefined,
    });
  }
  const waiting = (n: number, id: string, word: string, where: string, target: ActionTarget) => {
    if (n)
      list.push({
        id,
        day: g.day,
        block: g.block,
        cat: "mail",
        title: `${n} ${word}${n === 1 ? "" : id === "fax" ? "es" : "s"} to answer`,
        where,
        dp: 0,
        state: "open",
        column: "you",
        target,
      });
  };
  const atOffice = g.location === chapter.manifest.officeLocation;
  waiting(faxes, "fax", "fax", "Only at the embassy", { kind: "fax" });
  waiting(
    letters,
    "mail",
    "letter",
    atOffice ? "On your computer" : "On your BlockBerry",
    atOffice ? { kind: "pc" } : { kind: "phone-mail" },
  );
  const fixed = (id: string, day: number, block: number, title: string) =>
    list.push({ id, day, block, cat: "visit", title, dp: 0, state: "fixed", column: "you" });
  if (g.team && g.day <= ADVISER_DAY)
    fixed("adviser", ADVISER_DAY, 3, "The Minister’s adviser lands at six");
  fixed("arrival", chapter.manifest.days, 0, `${chapter.manifest.missionActor} arrives`);
  return list;
}
