import { create } from "zustand";
import type { ActionTarget } from "./next-actions";

/** Short-lived "open this place" requests from one component to another. Not saved. */
export type OpenTarget =
  | "fax"
  | "pc"
  | "phone-mail"
  | "phone-diary"
  | "tasks"
  | "demarches"
  /** Ask for the travel confirmation to the location named in `id`. */
  | "travel"
  | "end-block"
  /** The morning meeting, one job (its name is in `id`), the list of jobs, the cable to Capital. */
  | "meeting"
  | "job"
  | "team"
  /** Talk to the person whose name is in `id`, in the room. */
  | "talk"
  /** The contacts on the phone; with a guest in `id`, their page. */
  | "invite"
  | "cable";
/** The mission task, and who should do it, that the visit plan opens with. */
export interface TaskFocus {
  task: string;
  worker: string;
}
interface UiState {
  request: { target: OpenTarget; n: number; id?: string | undefined } | null;
  taskFocus: TaskFocus | null;
  /** Where the player asked to go from a window or the phone; the game screen takes them there. */
  follow: ActionTarget | null;
  /** The arranged meal that the player is about to go to, or sits at, by its number. */
  table: number | null;
  open: (target: OpenTarget, id?: string) => void;
  openTask: (focus: TaskFocus) => void;
  sitDown: (table: number | null) => void;
  goTo: (follow: ActionTarget | null) => void;
  clear: () => void;
  clearTask: () => void;
}
let counter = 0;
export const useUi = create<UiState>((set) => ({
  request: null,
  taskFocus: null,
  table: null,
  follow: null,
  open: (target, id) => set({ request: { target, n: ++counter, id } }),
  openTask: (taskFocus) => set({ taskFocus, request: { target: "tasks", n: ++counter } }),
  sitDown: (table) => set({ table }),
  goTo: (follow) => set({ follow }),
  clear: () => set({ request: null }),
  clearTask: () => set({ taskFocus: null }),
}));
