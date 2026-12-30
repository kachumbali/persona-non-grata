import { useEffect, useState } from "react";
import { MessageCircleQuestion, PhoneCall } from "lucide-react";
import type { ScreenId } from "../../chapters";
import { fill } from "../../secretary";
import { nextWord, noteFor, noteId, type Word } from "../../secretary-words";
import { useGame, type FirstHourOpened } from "../../store";
import { useUi } from "../../ui";
import { Portrait } from "../Portrait";
import { JobSheet } from "./JobSheet";
import { useSecretary } from "./use-team";
import "./dispatch.css";

/**
 * The secretary at the edge of the picture: speaks up when something matters, and explains the
 * screen when asked. Away from the embassy this is a call or a text.
 */
export function Secretary({ screen, view }: { screen: ScreenId; view: "city" | "place" }) {
  const g = useGame();
  const secretary = useSecretary();
  const [asked, setAsked] = useState(false);
  const [later, setLater] = useState("");
  const [job, setJob] = useState<string | null>(null);
  useEffect(() => setAsked(false), [screen, g.block]);
  if (!secretary) return null;
  const { data, person, first } = secretary;
  const next = nextWord(g, screen);
  const word = next?.id === later && !asked ? null : next;
  const text = word?.text ?? (asked ? data.notes[screen] : null);
  const away = g.location !== "embassy";
  const how = { call: "calls", text: "writes", invite: "says", tip: "explains" }[
    word?.kind ?? "tip"
  ];
  const done = () => {
    setAsked(false);
    if (word?.kind === "text") g.readTexts(g.textsRead + 1);
    if (word?.kind === "tip") g.markFirstHour(word.id as FirstHourOpened);
  };
  return (
    <>
      {text ? (
        <aside
          className="scene-tip secretary"
          data-view={view}
          data-kind={word?.kind ?? "tip"}
          aria-label={`A word from ${person.name}`}
        >
          <Portrait portrait={person.portrait} size={72} />
          <div className="scene-tip-text">
            <p className="secretary-name">
              {word?.kind === "call" && <PhoneCall className="inline size-4" aria-hidden />} {first}{" "}
              {word?.kind === "invite" && away ? "writes" : how}
            </p>
            <p>{text}</p>
            <Buttons word={word} onDone={done} onLook={setJob} onLater={setLater} />
          </div>
        </aside>
      ) : (
        <button
          type="button"
          className="secretary-button"
          data-view={view}
          aria-label={`Ask ${person.name}, your secretary: what can I do here?`}
          title={`Ask ${first}`}
          onClick={() => setAsked(true)}
        >
          <Portrait portrait={person.portrait} size={48} />
          <MessageCircleQuestion className="size-5" aria-hidden />
        </button>
      )}
      {job && <JobSheet id={job} onClose={() => setJob(null)} />}
    </>
  );
}

function Buttons({
  word,
  onDone,
  onLook,
  onLater,
}: {
  word: Word | null;
  onDone: () => void;
  onLook: (job: string) => void;
  onLater: (id: string) => void;
}) {
  const { sendTeam, callDone } = useGame();
  const { data } = useSecretary()!;
  if (word?.call) {
    const { job, who, name } = word.call;
    const say = (text: string) => fill(text, { who: name });
    return (
      <div className="secretary-buttons">
        <button
          type="button"
          className="retro-button dp-small-button"
          onClick={() => {
            // Somebody who has other work is a reason to look at the job, not to hang up.
            if (!sendTeam(job, who)) onLook(job);
            callDone();
          }}
        >
          {say(data.call.send)}
        </button>
        <button
          type="button"
          className="retro-button dp-small-button"
          onClick={() => {
            callDone();
            onLook(job);
          }}
        >
          {say(data.call.look)}
        </button>
        <button type="button" className="retro-button dp-small-button" onClick={callDone}>
          {say(data.call.leave)}
        </button>
      </div>
    );
  }
  if (word?.kind === "invite")
    return (
      <div className="secretary-buttons">
        <button
          type="button"
          className="retro-button dp-small-button"
          data-primary
          onClick={() => useUi.getState().open("meeting")}
        >
          Start the morning meeting
        </button>
        <button
          type="button"
          className="retro-button dp-small-button"
          onClick={() => {
            onDone();
            onLater(word.id);
          }}
        >
          Later
        </button>
      </div>
    );
  return (
    <button type="button" className="retro-button dp-small-button" onClick={onDone}>
      Got it
    </button>
  );
}

/** The same help inside a window: one or two sentences the first time, later on request. */
export function SecretaryNote({ screen }: { screen: ScreenId }) {
  const g = useGame();
  const secretary = useSecretary();
  const [asked, setAsked] = useState(false);
  if (!secretary) return null;
  const { data, person, first } = secretary;
  const open = asked || !!noteFor(g, screen);
  return (
    <aside className="secretary-note" aria-label={`Help from ${person.name}`}>
      <Portrait portrait={person.portrait} size={36} />
      {open && (
        <p>
          <strong>{first}:</strong> {data.notes[screen]}
        </p>
      )}
      <button
        type="button"
        className="retro-button dp-small-button"
        onClick={() => {
          g.markFirstHour(noteId(screen));
          setAsked(!open);
        }}
      >
        {open ? "Got it" : `Ask ${first}`}
      </button>
    </aside>
  );
}
