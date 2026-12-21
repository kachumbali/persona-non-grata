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
  | "end-block";
/** The mission task, and who should do it, that Staff & diary opens with. */
export interface TaskFocus {
  task: string;
  worker: string;
}
interface UiState {
  request: { target: OpenTarget; n: number; id?: string | undefined } | null;
  taskFocus: TaskFocus | null;
  open: (target: OpenTarget, id?: string) => void;
  openTask: (focus: TaskFocus) => void;
  clear: () => void;
  clearTask: () => void;
}
let counter = 0;
export const useUi = create<UiState>((set) => ({
  request: null,
  taskFocus: null,
  open: (target, id) => set({ request: { target, n: ++counter, id } }),
  openTask: (taskFocus) => set({ taskFocus, request: { target: "tasks", n: ++counter } }),
  clear: () => set({ request: null }),
  clearTask: () => set({ taskFocus: null }),
}));
