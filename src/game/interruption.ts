import { activeChapter } from "./chapters";
import { presentAt, type Timed } from "./presence";
import type { StoryEvent } from "./rules";

/** How a pop-up reaches the player. `door` and `fax` are the legacy look of events without a channel. */
export type InterruptionKind = "call" | "message" | "person" | "visit" | "door" | "fax";

export interface InterruptionCaller extends Timed {
  name?: string;
  location?: string;
  role?: string;
}

export interface InterruptionView {
  kind: InterruptionKind;
  header: string;
  text: string;
}

/**
 * The header and body of a story pop-up, given where the player is and which block it is. A visit
 * only comes to the door while the player is at the embassy and the colleague is in; otherwise it
 * arrives as a message with the event's `remoteText`. A caller standing in the same room speaks in
 * person with `inPersonText`; a written note from embassy staff stays a note.
 */
export function interruptionView(
  event: StoryEvent,
  caller: InterruptionCaller | undefined,
  playerLocation: string | undefined,
  block?: number,
): InterruptionView {
  const name = caller?.name;
  const inRoom =
    !!caller &&
    caller.location === playerLocation &&
    presentAt(caller, block) &&
    event.inPersonText;
  const staffNote =
    event.channel === "message" && caller?.location === activeChapter().manifest.officeLocation;
  if (inRoom && (event.channel === "call" || event.channel === "message") && !staffNote)
    return {
      kind: "person",
      header: `In person · ${name ?? "A colleague"}`,
      text: event.inPersonText!,
    };
  switch (event.channel) {
    case "visit":
      if (playerLocation === "embassy" && presentAt(caller, block))
        return {
          kind: "visit",
          header: `At your door · ${name ?? "A colleague"}`,
          text: event.text,
        };
      return {
        kind: "message",
        header: `Message · ${name ?? "Unknown sender"}`,
        text: event.remoteText ?? event.text,
      };
    case "message":
      return { kind: "message", header: `Message · ${name ?? "Unknown sender"}`, text: event.text };
    case "call":
      return { kind: "call", header: `Phone call · ${name ?? "Unknown caller"}`, text: event.text };
    default:
      // Events without a channel keep the look they always had.
      if (caller?.location === "embassy")
        return {
          kind: "door",
          header: `${name ?? "A colleague"} appears at your door`,
          text: event.text,
        };
      if (caller?.role?.toLowerCase().includes("capital"))
        return { kind: "fax", header: "The secure fax starts printing", text: event.text };
      return { kind: "call", header: `Phone call · ${name ?? "Unknown caller"}`, text: event.text };
  }
}
