import { useEffect, useState } from "react";

/** No movement and no waiting for people who asked their device for that. */
export const calm = (): boolean =>
  typeof matchMedia !== "function" || matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Time to read a paragraph before the next one comes by itself, in milliseconds. */
const readingTime = (text: string): number => 700 + text.split(/\s+/).length * 230;

/**
 * Shows paragraphs one after the other, so that the end of a story does not give it away. The
 * next one comes with `more` or after the time it takes to read the one before.
 */
export function useReveal(id: string, lines: string[]) {
  const [step, setStep] = useState({ id, shown: 1 });
  const shown = calm() ? lines.length : step.id === id ? step.shown : 1;
  const done = shown >= lines.length;
  const last = lines[shown - 1] ?? "";
  const more = () => setStep({ id, shown: shown + 1 });
  useEffect(() => {
    if (done) return;
    const timer = window.setTimeout(() => setStep({ id, shown: shown + 1 }), readingTime(last));
    return () => window.clearTimeout(timer);
  }, [id, shown, done, last]);
  return { shown, done, more };
}
