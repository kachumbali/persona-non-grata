import type { Aftermath } from "../aftermath";
import type { Invitation } from "../calendar";
import type { ChoiceGate } from "../character";
import type { Topic } from "../dialogues";
import type { DispatchPack, Place } from "../dispatch/types";
import type { Clipping } from "../press";
import type { Action, Effects, Email, MeterKey, Meters, StoryChoice, StoryEvent } from "../rules";

export interface BlockDef {
  name: string;
  /** Start of the block, in minutes after midnight. */
  time: number;
  /** What a social outing in this block is called (Lunch, Dinner, …). */
  social: string;
}

export interface EndingText {
  title: string;
  text: string;
}

/**
 * One ending rule. Rules are checked in order and the first match wins.
 * Every condition present must hold. A rule with `finalDay` is only checked on the last day.
 * A rule with no conditions always matches (use it as the final fallback).
 */
export interface EndingRule {
  ending: string;
  finalDay?: boolean;
  /** Matches when every listed meter is at or below its value. */
  meterAtMost?: Partial<Record<MeterKey, number>>;
  /** Matches when every listed meter is at or above its value. */
  meterAtLeast?: Partial<Record<MeterKey, number>>;
  /** Matches when any mission task is unconfirmed. */
  missionIncomplete?: boolean;
}

/** A reference to one step of one mission task. */
export interface StepRef {
  task: string;
  step: string;
}

export interface RouteBase extends ChoiceGate {
  id: string;
  label: string;
  dp: number;
  days: number;
  counts?: string[];
  statDrift?: { stat: import("../rules").StatKey; delta: number };
}

export interface MissionRoute extends RouteBase {
  kind: "official" | "favour" | "money" | "eu" | "knowledge";
  cash: number;
  fromGeneralFunds?: boolean;
  effects?: Partial<Record<"confidence" | "goodwill" | "morale" | "sanity", number>>;
  requires?: {
    trust?: { character: string; min: number };
    trustOrFavour?: { character: string; min: number };
    favour?: string;
    fact?: string;
    flag?: string;
    outcome?: { story: string; outcome: string };
    expiresDay?: number;
    expiresOnFlag?: string;
    expiresOnFlags?: string[];
  };
  quality: "good" | "adequate";
  consequences?: {
    oweFavour?: string;
    flag?: string;
    trust?: Record<string, number>;
    delayed?: { day: number; flag?: string; trust?: Record<string, number> };
  };
  result: string;
}

export interface DemarcheRoute extends RouteBase {
  kind: "self" | "colleague" | "eu" | "note";
}

export interface Demarche {
  id: string;
  subject: string;
  instruction: string;
  issuedDay: number;
  issuedBlock: number;
  issuedMinute?: number;
  deadlineDay: number;
  deadlineBlock: number;
  level: "desk" | "director" | "deputy-minister";
  recipient: string;
  talkingPoints: string[];
  routes: DemarcheRoute[];
  report: { good: string; adequate: string; failed: string };
  fact?: string;
  absurd?: boolean;
  conflictsWith?: string;
  supersededBy?: { day: number; block: number; demarcheId: string };
  traitOptions?: { id: string; label: string; requiresTrait: string; result: string }[];
  gossipOptions?: { id: string; label: string; requiresFact: string; result: string }[];
}

export interface DemarchePack {
  instructions: Demarche[];
  colleagueLines: Record<string, string>;
  colleagueLevels: Record<string, "desk" | "director" | "deputy-minister">;
  unrequested: { id: string; text: string; effects: Effects }[];
}

/**
 * One step of a mission task. The steps of a task are done in order (a step needs the one before
 * it); the task is confirmed when its last step is done. Every step can be done by the player in
 * person (`dp`), by a colleague who has the skill (`skill`, default the task id) or, where a mail
 * carries `confirmsStep`, by answering that mail.
 */
export interface MissionStep {
  id: string;
  /** What the step is, as shown on the dashboard and in the diary. */
  label: string;
  /** A short noun for "needs the ..." messages on other steps. */
  short: string;
  earliestDay: number;
  /** Diplomatic Points the player spends doing it in person (default 2). */
  dp?: number;
  /** Skill a colleague needs to do it for the player (default: the task id). */
  skill?: string;
  /** Cash drawn from the ring-fenced mission reserve when the step is done. */
  cash?: number;
  requiresStep?: StepRef;
  /** In person only: the player needs this much trust with the character. */
  requiresTrust?: { character: string; min: number };
  gatekeeper?: string;
  routes?: MissionRoute[];
  /** Result text, recorded when the step is done. */
  result: string;
}

/** What a setback does to one step. A done step is reopened; a pending one only changes. */
export interface SetbackTarget extends StepRef {
  /** New label from the day the setback lands (also for a reopened step). */
  label?: string;
  /** Extra cash for a step that cannot have been done yet (earliestDay after the setback). */
  cashDelta?: number;
}

/** A scripted setback: on `day` Capital or the host changes the arrangements. */
export interface Setback {
  id: string;
  day: number;
  /** Id of the mail that explains it (arrives on `day`). */
  mail: string;
  /** Line for the situation report and log when it lands. */
  text: string;
  targets: SetbackTarget[];
}

export interface ChapterEconomy {
  startFunds: number;
  visitReserves: Record<string, number>;
  supplement: { amount: number; goodwillCost: number; delay: number };
  reserveRelease: { amount: number; goodwillCost: number };
  lateFuel: { protectedFlag: string; cost: number };
}

/**
 * A chapter-wide first-day rule: mail whose sender starts with `from` that arrived on `day` is not
 * marked ignored until the block `untilBlock` (0-based) has ended. Also the first ignored mail of a
 * posting costs half.
 */
export interface FirstDayGrace {
  from: string;
  day: number;
  untilBlock: number;
}

export interface ChapterManifest {
  firstDayGrace?: FirstDayGrace;
  hostLanguage?: {
    id: string;
    name: string;
    description: string;
    mistranslations?: string[];
    formalSlang?: string[];
    homework?: {
      from: string;
      subject: string;
      body: string;
      reply: string;
      ignore: string;
      quit: string;
    };
    exam?: {
      day: number;
      block: number;
      examiner: string;
      examinerId?: string;
      portrait?: string;
      traits?: string[];
      lines?: { pass: string; narrow: string; fail: string; spectacular: string };
      questions: { id: string; prompt: string; answers: { text: string; correct: boolean }[] }[];
    };
    teachers?: { id: string; name: string; character?: string; points: number; fee: number }[];
  };
  id: string;
  /** Player-facing short name, e.g. "Chapter 1". */
  label: string;
  title: string;
  year: number;
  era: string;
  city: string;
  post: string;
  playerRank: string;
  /** Who arrives on the last day (shown as "Minister in N days"). */
  missionActor: string;
  days: number;
  blocks: [BlockDef, ...BlockDef[]];
  missionTasks: Record<string, string>;
  missionQualityTexts?: Record<string, { good: string; adequate: string }>;
  adequateArrivalConfidence?: number;
  /** Ordered steps for each mission task. */
  missionSteps: Record<string, MissionStep[]>;
  setbacks: Setback[];
  endings: Record<string, EndingText>;
  debrief?: {
    epithets: {
      id: string;
      text: string;
      trait?: string;
      counter?: string;
      threshold?: number;
      flag?: string;
      outcome?: { event: string; choice: string };
    }[];
    variants: Record<string, { trait?: string; reputation?: string; text: string }[]>;
    board: Record<string, { good: string; mixed: string; bad: string }>;
    payslip: {
      base: number;
      acting: number;
      hardship: number;
      drinkDeduction: number;
      moneyRouteDeduction: number;
      advance?: number;
      languageAllowance?: number;
    };
  };
  endingRules: EndingRule[];
  startMeters: Meters;
  startEnergy: number;
  startComposure: number;
  startTrust: number;
  startLocation: string;
  /** Where the staff work; delegation and baseline duties only apply there. */
  officeLocation: string;
  startRoom: string;
  startRelationships: { a: string; b: string; value: number; tags?: string[] }[];
  openingLog: string;
  economy: ChapterEconomy;
}

export interface CampaignCharacter {
  id: string;
  name: string;
  role: string;
  age?: number;
  location: string;
  /** The blocks in which they are at their location; absent means always. See presence.ts. */
  hours?: PlaceBlock[];
  likes: string[];
  dislikes: string[];
  skills: string[];
  line: string;
  refusalGreeting?: string;
  traits: string[];
  wants: string;
  gender: string;
  portrait: string;
  /** Two or three sentences shown in the notebook once the player has met them. */
  bio?: string;
  /** One sentence for writers on how they speak. Not shown to players. */
  voice?: string;
}
export interface CampaignVenue {
  id: string;
  name: string;
  setting: string;
  cost: number;
  description: string;
  /** Who can be taken there: colleagues only, or only people from outside the embassy. */
  guests?: "staff" | "outside";
  /** People who must not be seen there, by id. */
  notFor?: string[];
  open: PlaceBlock[];
  /** The place on the town map that it belongs to, if it can be visited anyway. */
  location?: string;
  /** Its sign on the town map and its picture. */
  view: Omit<Place, "name">;
}
export interface InviteLines {
  yes: string;
  /** No time then: `{when}` is the time they suggest. */
  busy: string;
  /** They do not like the place: `{place}` is the one they suggest. */
  place: string;
  /** They do not trust the player enough. */
  no: string;
  /** The player did not come. */
  missed: string;
  /** The first meal together; who has a scene in hospitality.json does not need one. */
  table?: { text: string; choices: TableChoice[] };
}
export interface TableChoice {
  id: string;
  label: string;
  result: string;
  trust?: number;
  effects?: Effects;
  composure?: number;
  /** It is about work: colleagues do not like that at dinner. */
  work?: boolean;
  /** What the guest says about it at the next meal. */
  later?: string;
}
export interface InviteData {
  /** Nobody answers the call; the guest is out on a job. */
  silent: string;
  away: string;
  people: Record<string, InviteLines>;
  /** Every other meal, and a coffee. */
  again: { text: string; coffee: string; choices: TableChoice[] };
}
export interface HospitalityChoice {
  id: string;
  label: string;
  result: string;
  flag?: string;
  teaches?: string;
}
export interface HospitalityVariant {
  requiresFlag: string;
  context: string;
  text: string;
}
export interface HospitalityScene {
  id: string;
  guest: string;
  stage: "first" | "followup";
  title: string;
  context: string;
  text: string;
  /** Set by every follow-up reply; after it resolves, ordinary hospitality resumes. */
  completionFlag?: string;
  /** Alternative framing selected from earlier dialogue or hospitality choices. */
  variants?: HospitalityVariant[];
  choices: HospitalityChoice[];
}
export interface CampaignLocation {
  id: string;
  name: string;
  description: string;
  /** Character ids usually found here. */
  regulars?: string[];
  /** One short line per block of the day. */
  atmosphere?: Partial<Record<PlaceBlock, string>>;
  work: string;
  effects: Effects;
  cost: number;
}
export const PLACE_BLOCKS = ["morning", "midday", "afternoon", "evening"] as const;
export type PlaceBlock = (typeof PLACE_BLOCKS)[number];
export interface Campaign {
  characters: CampaignCharacter[];
  venues: CampaignVenue[];
  locations: CampaignLocation[];
  dialogue: Record<string, { text: string; choices: StoryChoice[] }>;
  events: StoryEvent[];
  gossip?: GossipItem[];
}
export interface GossipItem {
  id: string;
  text: string;
  subject: string;
  knowers: string[];
  sensitivity: number;
  truth: "true" | "false" | "half-true";
  day: number;
  source: "conversation" | "press" | "reception" | "overheard";
  requiresLanguage?: { language: string; min: number };
  garbled?: string;
}
export interface PressData {
  outlets: { id: string; name: string; voice: string }[];
  clippings: Clipping[];
  scenario: Record<string, string[]>;
}
export interface PostingBriefingData {
  from: string;
  subject: string;
  intro: string;
  sections: { title: string; text: string }[];
  tips: BriefingTip[];
}
/** When a first-day tip is of use; the conditions are in tips.ts. */
export const TIP_MOMENTS = ["town", "office", "planned", "away", "midday", "afternoon"] as const;
export type TipMoment = (typeof TIP_MOMENTS)[number];
/** One thing the secretary explains on the first day. */
export interface BriefingTip {
  id: string;
  when: TipMoment;
  text: string;
}
export interface ConversationPayoff {
  source: string;
  flag: string;
  text: string;
  effects: Effects;
}
export interface EmbassyRoom {
  id: string;
  name: string;
  x: number;
  z: number;
  floor: string;
  kind: string;
  note: string;
}
export interface EmbassyStaff {
  id: string;
  name: string;
  role: string;
  room: string;
  face: number;
  x: number;
  z: number;
  animal?: string;
}
export interface EmbassyData {
  rooms: EmbassyRoom[];
  staff: EmbassyStaff[];
}

/** Effects on the four meters only (no money). */
export type MeterEffects = Partial<Record<"confidence" | "goodwill" | "morale" | "sanity", number>>;
/** One thing at risk in a crisis: what saving it gives and what letting it go costs. */
export interface CrisisStake {
  id: string;
  label: string;
  atRisk: string;
  saved: string;
  lost: string;
  savedEffects?: MeterEffects;
  savedTrust?: Record<string, number>;
  lostEffects?: MeterEffects;
  lostTrust?: Record<string, number>;
  /** General funds lost; never taken from the visit or mission reserves. */
  lostCash?: number;
  /** A step that must be done again, if it is done or in delivery. */
  reopen?: { task: string; step: string };
  /** For the rest of the posting the meter cannot rise above 100 minus the sum of its scars. */
  scar?: MeterEffects;
  /** Who can save this for 0 DP with one favour they owe the player. */
  favourFrom?: string;
  favourLabel?: string;
  /** Abandoning it makes every later rescue cost 1 DP more. */
  staff?: boolean;
}
export interface Crisis {
  id: string;
  day: number;
  block: number;
  npc: string;
  title: string;
  /** Shown with the morning's news on the day before. */
  omen: string;
  text: string;
  stakes: CrisisStake[];
}

export interface ChapterPack {
  manifest: ChapterManifest;
  campaign: Campaign;
  hospitality: HospitalityScene[];
  /** What people answer when the player invites them, and what happens at the table. */
  invites?: InviteData;
  dialogues: Record<string, Topic[]>;
  emails: Email[];
  invitations: Invitation[];
  press: PressData;
  postingBriefing: PostingBriefingData;
  conversationPayoffs: ConversationPayoff[];
  staffDuties: Record<string, string>;
  /** Scheduled crises; a chapter without them leaves this out. */
  crises?: Crisis[];
  embassy: EmbassyData;
  euRepresentation: Record<string, string>;
  mailChoices: Record<string, Partial<Record<Action, string>>>;
  demarches: DemarchePack;
  /** Delayed consequences of conversation choices (see aftermath.ts). */
  aftermaths?: Aftermath[];
  /** Small talk for a character with no new topic, by character id. */
  idle?: Record<string, { warm: string; cool: string }>;
  /** The jobs the team is sent to (src/game/team.ts); a chapter without them leaves these out. */
  dispatch?: DispatchPack;
  secretary?: SecretaryData;
  prologue?: PrologueData;
  cables?: CableData;
}

/** The player's secretary: one of two people, chosen at random when a posting starts. */
export interface SecretaryPerson {
  id: string;
  name: string;
  gender: "female" | "male";
  portrait: string;
  /** Used when the player has chosen the same portrait. */
  spare: string;
}
/** Every screen the secretary has something to say about. */
export const SCREENS = [
  "town",
  "embassy",
  "ministry",
  "un",
  "eu",
  "golf",
  "pressclub",
  "bar",
  "pc-mail",
  "pc-team",
  "pc-tasks",
  "pc-agenda",
  "pc-watch",
  "pc-demarches",
  "pc-cable",
  "fax",
  "phone",
  "press",
] as const;
export type ScreenId = (typeof SCREENS)[number];

export interface SecretaryData {
  people: SecretaryPerson[];
  notes: Record<ScreenId, string>;
  /** How the morning meeting begins, by day; `later` for all the others. */
  meeting: Record<string, string>;
  invite: string;
  call: { text: string; send: string; look: string; leave: string };
  texts: Record<SecretaryText, string>;
}
export type SecretaryText = "faxes" | "open" | "newJob" | "talks" | "cable" | "lapsed" | "found";

/** What a choice on the plane changes before the first morning. */
export interface PrologueEffect {
  funds?: number;
  confidence?: number;
  goodwill?: number;
  energy?: number;
  trust?: Record<string, number>;
}
export const PROLOGUE_PICTURES = ["bedroom", "airfield", "cabin", "storm", "golf"] as const;
export interface PrologueStep {
  id: string;
  picture: (typeof PROLOGUE_PICTURES)[number];
  where: string;
  things?: string[];
  /** The secretary stands in the picture; `{name}` is their name. */
  secretary?: boolean;
  lines: string[];
  /** Either a button that goes on, or answers with what follows from them. */
  next?: string;
  answers?: { say: string; then: string; got?: string; effect?: PrologueEffect }[];
}
export interface PrologueData {
  steps: PrologueStep[];
}

/** The evening cable: how each job sounds when the player makes it sound better. */
export interface CableData {
  shine: Record<string, string>;
  /** For everything else; `{title}` is what it was. */
  other: string;
  quiet: { title: string; plain: string; shine: string };
  replies: { plain: string[]; shine: string[] };
}
