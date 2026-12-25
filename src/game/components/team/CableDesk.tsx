import { useState } from "react";
import { cableTopics, canWriteCable, useGame } from "../../store";
import { CABLE_DP } from "../../team";
import type { Tone } from "../../cables";
import "./dispatch.css";

/** Write to Capital: choose what to report, and how it sounds. Older cables stay below. */
export function CableDesk() {
  const g = useGame();
  const [topic, setTopic] = useState<string | null>(null);
  const topics = cableTopics(g);
  const chosen = topics.find((t) => t.id === topic) ?? topics[0];
  const today = g.cables.find((cable) => cable.day === g.day);
  const send = (tone: Tone) => chosen && g.writeCable(chosen.id, tone);
  return (
    <div className="cable-desk">
      <h3 className="dp-list-title">Cable to Capital · Day {g.day}</h3>
      {today ? (
        <div role="status">
          <p className="cable-paper">{today.text}</p>
          <p className="dp-text">{today.reply}</p>
          <ul className="talk-changes">
            <li data-good>HQ +{today.hq}</li>
          </ul>
        </div>
      ) : !canWriteCable(g) || !chosen ? (
        <p>
          Capital reads one cable a day. You can write it from the afternoon on, when there is
          something to report.
        </p>
      ) : (
        <>
          <fieldset className="cable-topics">
            <legend>What do you report?</legend>
            {topics.map((t) => (
              <label key={t.id}>
                <input
                  type="radio"
                  name="cable-topic"
                  checked={t.id === chosen.id}
                  onChange={() => setTopic(t.id)}
                />
                <span>{t.title}</span>
              </label>
            ))}
          </fieldset>
          <div className="cable-ways">
            {(
              [
                ["plain", "As it was", "Capital likes it a little."],
                ["shine", "A little better than it was", "Capital likes it more, if it is true."],
              ] as const
            ).map(([tone, name, note]) => (
              <section key={tone} aria-label={name}>
                <h4>{name}</h4>
                <p className="cable-paper">{chosen[tone]}</p>
                <p className="text-sm">{note}</p>
                <button
                  type="button"
                  className="retro-button dp-small-button"
                  onClick={() => send(tone)}
                >
                  Send this one · {CABLE_DP} DP
                </button>
              </section>
            ))}
          </div>
          {g.planError && (
            <p role="alert" className="text-sm text-destructive">
              {g.planError}
            </p>
          )}
        </>
      )}
      {g.cables.some((cable) => cable.day !== g.day) && (
        <details>
          <summary>Older cables</summary>
          <ul>
            {g.cables
              .filter((cable) => cable.day !== g.day)
              .map((cable) => (
                <li key={cable.day}>
                  Day {cable.day}: {cable.text}
                </li>
              ))}
          </ul>
        </details>
      )}
    </div>
  );
}
