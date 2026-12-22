import { useEffect, useState } from "react";
import city from "@/assets/port-hesperia.jpg";
import { Button } from "@/components/ui/button";
import { activeChapter } from "../chapters";

const INTRO_DURATION_MS = 5000;

/** A short adventure-game title reveal. Reduced-motion visitors get a static title card. */
export function IntroScreen({ onComplete }: { onComplete: () => void }) {
  const chapter = activeChapter().manifest;
  const [motionAllowed, setMotionAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setMotionAllowed(!preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (motionAllowed !== true) return;
    const timer = window.setTimeout(onComplete, INTRO_DURATION_MS);
    const skipWithEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onComplete();
    };
    window.addEventListener("keydown", skipWithEscape);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", skipWithEscape);
    };
  }, [motionAllowed, onComplete]);

  return (
    <main className="intro-screen" style={{ backgroundImage: `url(${city})` }}>
      <div className="intro-route" aria-hidden="true">
        <span />
      </div>
      <section className="intro-content" aria-label="Game introduction">
        <p className="intro-presents">Republic of Bellaluxe presents</p>
        <p className="intro-kicker">A diplomatic misadventure</p>
        <h1 className="intro-logo" aria-label="Persona Non Grata">
          <span className="intro-logo-line intro-persona">Persona</span>
          <span className="intro-logo-line intro-non-grata">Non Grata</span>
        </h1>
        <p className="intro-chapter">
          <span>{chapter.label}</span>
          <span aria-hidden="true">·</span>
          <span>{chapter.title}</span>
        </p>
        <p className="intro-tagline">
          Fifteen working days. One absent Ambassador. Absolutely no preparation.
        </p>
      </section>
      <div className="intro-controls">
        <Button type="button" className="retro-button intro-skip" onClick={onComplete}>
          {motionAllowed === false ? "Continue to menu" : "Skip intro"}
        </Button>
        {motionAllowed !== false && <p>or press Esc</p>}
      </div>
    </main>
  );
}
