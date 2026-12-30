/**
 * What the secretary says at this moment, most pressing first: a call about a job that runs out,
 * the invitation to the morning meeting, a text, and on the first day an explanation. Pure.
 */
import { activeChapter, type ScreenId } from "./chapters";
import { fill } from "./secretary";
import type { FirstHourOpened, GameState } from "./store";
import { meetingOpen, openJobs, secretaryCall, teamPack } from "./team";
import { currentTip } from "./tips";

export interface Word {
  kind: "call" | "invite" | "text" | "tip";
  id: string;
  text: string;
  call?: { job: string; who: string; name: string };
}

/** Explained by the tips of the first day already. */
const TOLD_BY_TIPS: ScreenId[] = ["town", "embassy"];

export function nextWord(g: GameState, screen: ScreenId): Word | null {
  const chapter = activeChapter();
  const data = chapter.secretary;
  if (!data || g.ending) return null;
  if (g.team && !g.team.play.now) {
    const pack = teamPack();
    const call = g.called === `${g.day}:${g.block}` ? null : secretaryCall(pack, g.team, g.block);
    if (call) {
      const name = pack.people[call.who]!.name;
      const job = pack.jobs.find((j) => j.id === call.job)!.title;
      return {
        kind: "call",
        id: `call-${g.day}-${g.block}`,
        text: fill(data.call.text, { job, who: name }),
        call: { job: call.job, who: call.who, name },
      };
    }
    if (meetingOpen(g.team, g.block) && g.location === chapter.manifest.officeLocation) {
      const jobs = openJobs(pack, g.team, g.block).length;
      if (jobs)
        return { kind: "invite", id: `meeting-${g.day}`, text: fill(data.invite, { jobs }) };
    }
    const text = g.texts[g.textsRead];
    if (text) return { kind: "text", id: `text-${g.textsRead}`, text: text.text };
  }
  const tip = currentTip(g, screen === "town" ? "city" : "place", chapter);
  if (tip) return { kind: "tip", id: `tip:${tip.id}`, text: tip.text };
  return noteFor(g, screen);
}

export const noteId = (screen: ScreenId): FirstHourOpened => `tip:note-${screen}`;

/** The explanation of a screen, the first time it is seen in a first posting. */
export function noteFor(g: Pick<GameState, "firstHour">, screen: ScreenId): Word | null {
  const text = activeChapter().secretary?.notes[screen];
  const known = g.firstHour.dismissed || g.firstHour.opened.includes(noteId(screen));
  return text && !known && !TOLD_BY_TIPS.includes(screen)
    ? { kind: "tip", id: noteId(screen), text }
    : null;
}
