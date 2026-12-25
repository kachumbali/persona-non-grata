import { useEffect } from "react";
import { blocks } from "../../rules";
import { useGame } from "../../store";
import { Portrait } from "../Portrait";
import { useSecretary } from "./use-team";

/** The secretary's texts on the phone, the newest first. */
export function Texts() {
  const texts = useGame((s) => s.texts);
  const readTexts = useGame((s) => s.readTexts);
  const secretary = useSecretary();
  useEffect(() => readTexts(texts.length), [readTexts, texts.length]);
  if (!secretary) return null;
  const { person } = secretary;
  return (
    <section aria-label={`Texts from ${person.name}`} className="phone-texts">
      <header>
        <Portrait portrait={person.portrait} size={48} />
        <p>
          <strong>{person.name}</strong>
          <span>Your secretary</span>
        </p>
      </header>
      {!texts.length && <p>No texts yet.</p>}
      <ul>
        {[...texts].reverse().map((text, i) => (
          <li key={texts.length - i}>
            <span>
              Day {text.day}, {blocks()[text.block]?.name.toLowerCase()}
            </span>
            {text.text}
          </li>
        ))}
      </ul>
    </section>
  );
}
