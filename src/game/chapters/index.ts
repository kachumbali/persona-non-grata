import type { Aftermath } from "../aftermath";
import type { Invitation } from "../calendar";
import type { Topic } from "../dialogues";
import type { DispatchPack } from "../dispatch/types";
import type { CableData, PrologueData, SecretaryData } from "./types";
import type { Action, Email } from "../rules";
import type {
  Campaign,
  ChapterManifest,
  ChapterPack,
  ConversationPayoff,
  Crisis,
  EmbassyData,
  HospitalityScene,
  InviteData,
  PostingBriefingData,
  PressData,
  DemarchePack,
} from "./types";
import campaign from "./port-hesperia-2006/campaign.json";
import chapter from "./port-hesperia-2006/chapter.json";
import conversationPayoffs from "./port-hesperia-2006/conversation-payoffs.json";
import dialogues from "./port-hesperia-2006/dialogues.json";
import embassy from "./port-hesperia-2006/embassy.json";
import invites from "./port-hesperia-2006/invites.json";
import hospitality from "./port-hesperia-2006/hospitality.json";
import emails from "./port-hesperia-2006/emails.json";
import euRepresentation from "./port-hesperia-2006/eu-representation.json";
import invitations from "./port-hesperia-2006/invitations.json";
import mailChoices from "./port-hesperia-2006/mail-choices.json";
import postingBriefing from "./port-hesperia-2006/posting-briefing.json";
import press from "./port-hesperia-2006/press.json";
import staffDuties from "./port-hesperia-2006/staff-duties.json";
import demarches from "./port-hesperia-2006/demarches.json";
import aftermaths from "./port-hesperia-2006/aftermaths.json";
import idle from "./port-hesperia-2006/idle.json";
import crises from "./port-hesperia-2006/crises.json";
import cables from "./port-hesperia-2006/cables.json";
import prologue from "./port-hesperia-2006/prologue.json";
import secretary from "./port-hesperia-2006/secretary.json";
import dispatchCast from "./port-hesperia-2006/dispatch-cast.json";
import dispatchContacts from "./port-hesperia-2006/dispatch-contacts.json";
import dispatchDays from "./port-hesperia-2006/dispatch-days.json";
import dispatchJobs from "./port-hesperia-2006/dispatch-jobs.json";
import dispatchVisit from "./port-hesperia-2006/dispatch-visit.json";

export type * from "./types";

export const DEFAULT_CHAPTER_ID = "port-hesperia-2006";

export const portHesperia2006: ChapterPack = {
  manifest: chapter as unknown as ChapterManifest,
  campaign: campaign as unknown as Campaign,
  hospitality: hospitality as HospitalityScene[],
  invites: invites as InviteData,
  dialogues: dialogues as unknown as Record<string, Topic[]>,
  emails: emails as unknown as Email[],
  invitations: invitations as unknown as Invitation[],
  press: press as unknown as PressData,
  postingBriefing: postingBriefing as PostingBriefingData,
  conversationPayoffs: conversationPayoffs as unknown as ConversationPayoff[],
  staffDuties: staffDuties as Record<string, string>,
  embassy: embassy as EmbassyData,
  euRepresentation: euRepresentation as Record<string, string>,
  mailChoices: mailChoices as Record<string, Partial<Record<Action, string>>>,
  demarches: demarches as DemarchePack,
  aftermaths: aftermaths as unknown as Aftermath[],
  idle: idle as Record<string, { warm: string; cool: string }>,
  crises: crises as unknown as Crisis[],
  dispatch: {
    ...dispatchCast,
    ...dispatchVisit,
    jobs: dispatchJobs,
    days: dispatchDays,
    contacts: dispatchContacts,
  } as unknown as DispatchPack,
  secretary: secretary as unknown as SecretaryData,
  prologue: prologue as unknown as PrologueData,
  cables: cables as CableData,
};

const registry = new Map<string, ChapterPack>([[portHesperia2006.manifest.id, portHesperia2006]]);
let activeId = DEFAULT_CHAPTER_ID;

/** Make a chapter available by id (tests register fixtures; later chapters register here). */
export function registerChapter(pack: ChapterPack): void {
  registry.set(pack.manifest.id, pack);
}
export function listChapters(): ChapterPack[] {
  return [...registry.values()];
}
export function getChapter(id: string): ChapterPack {
  const pack = registry.get(id);
  if (!pack) throw new Error(`Unknown chapter: ${id}`);
  return pack;
}
export function activeChapter(): ChapterPack {
  return getChapter(activeId);
}
export function activeChapterId(): string {
  return activeId;
}
export function setActiveChapter(id: string): void {
  getChapter(id);
  activeId = id;
}
