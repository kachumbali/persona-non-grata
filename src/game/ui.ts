import { create } from "zustand";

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
  | "cable";
/** The mission task, and who should do it, that Staff & diary opens with. */
export interface TaskFocus {
  task: string;
  worker: string;
}
/** The guest and venue the diary's hospitality section opens with. */
export interface SocialFocus {
  guest: string;
  venue: string;
}
interface UiState {
  request: { target: OpenTarget; n: number; id?: string | undefined } | null;
  taskFocus: TaskFocus | null;
  socialFocus: SocialFocus | null;
  open: (target: OpenTarget, id?: string) => void;
  openTask: (focus: TaskFocus) => void;
  openSocial: (focus: SocialFocus) => void;
  clear: () => void;
  clearTask: () => void;
  clearSocial: () => void;
}
let counter = 0;
export const useUi = create<UiState>((set) => ({
  request: null,
  taskFocus: null,
  socialFocus: null,
  open: (target, id) => set({ request: { target, n: ++counter, id } }),
  openTask: (taskFocus) => set({ taskFocus, request: { target: "tasks", n: ++counter } }),
  openSocial: (socialFocus) => set({ socialFocus, request: { target: "tasks", n: ++counter } }),
  clear: () => set({ request: null }),
  clearTask: () => set({ taskFocus: null }),
  clearSocial: () => set({ socialFocus: null }),
}));
