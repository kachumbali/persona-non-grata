/** What every colleague at the embassy is doing in this part of the day, and what is left of it. */
import { activeChapter } from "./chapters";
import { capacityLedger, participantTime, STAFF_DP, staffDuty } from "./economy";
import { campaign } from "./rules";
import type { GameState } from "./store";
import { available, teamPack } from "./team";

export interface StaffState {
  id: string;
  /** `busy`: no points left. `job`: out on a job of the team. `off`: it is evening. */
  kind: "free" | "busy" | "job" | "off";
  free: number;
  total: number;
  /** One or two words for a small space. */
  word: string;
  /** What takes the points. */
  detail: string;
  /** Whether this person can still be sent to one of today's team jobs. */
  canGo: boolean;
}

type State = Pick<GameState, "pending" | "block" | "team">;
const EVENING = 3;

const isStaff = (id: string) =>
  campaign().characters.find((c) => c.id === id)?.location ===
  activeChapter().manifest.officeLocation;

export function staffState(g: State, id: string): StaffState | null {
  if (!isStaff(id)) return null;
  const canGo = !!g.team && g.block !== EVENING && available(teamPack(), g.team).includes(id);
  const base = { id, free: 0, total: STAFF_DP, canGo };
  if (g.block === EVENING)
    return { ...base, kind: "off", word: "Off duty", detail: "The working day is over." };
  const plans = g.pending.filter(
    (p) => (p.job && p.worker === id) || participantTime(p, id, g.block) > 0,
  );
  const job = plans.find((p) => p.job);
  if (job) return { ...base, kind: "job", word: "On a job", detail: job.source };
  const row = capacityLedger(g.pending, g.block).find((r) => r.id === id);
  const free = row?.free ?? 0;
  const detail = [
    row?.used ? `Your task: ${plans.map((p) => p.source).join(", ")}` : "",
    row?.baseline ? `Routine work: ${staffDuty(id)}` : "",
  ]
    .filter(Boolean)
    .join(". ");
  return free > 0
    ? { ...base, kind: "free", free, word: `${free} of ${STAFF_DP} free`, detail }
    : { ...base, kind: "busy", word: "Busy", detail };
}

export const staffStates = (g: State): StaffState[] =>
  campaign().characters.flatMap((c) => staffState(g, c.id) ?? []);
