import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const reducedMotion = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The painted picture that fills the screen, with whatever stands in it. Children are placed in
 * percent of the painting. On a wide screen the whole painting shows; on a phone it fills the
 * height and is looked around sideways, by swiping or with the two arrows.
 */
export function Scene({
  picture,
  view,
  focus = 50,
  marks = [],
  children,
}: {
  picture: ReactNode;
  /** Changes when another picture is shown, so that the view starts at `focus` again. */
  view: string;
  /** Where to look first, in percent of the painting's width. */
  focus?: number;
  /** Positions of things that want attention: an arrow says so when one is out of sight. */
  marks?: number[];
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [span, setSpan] = useState<[number, number]>([0, 100]);
  const measure = useCallback(() => {
    const el = box.current;
    if (!el || !el.scrollWidth) return;
    setSpan([
      (el.scrollLeft / el.scrollWidth) * 100,
      ((el.scrollLeft + el.clientWidth) / el.scrollWidth) * 100,
    ]);
  }, []);
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollLeft = (focus / 100) * el.scrollWidth - el.clientWidth / 2;
    measure();
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);
  const look = (direction: 1 | -1) => {
    const el = box.current;
    el?.scrollBy?.({
      left: direction * el.clientWidth * 0.8,
      behavior: reducedMotion() ? "auto" : "smooth",
    });
  };
  const [from, to] = span;
  return (
    <div className="scene-view">
      <div ref={box} className="scene-scroll" onScroll={measure}>
        <div className="scene-stage">
          {picture}
          {children}
        </div>
      </div>
      {from > 1 && (
        <button
          type="button"
          className="scene-look"
          data-side="left"
          data-marked={marks.some((x) => x < from)}
          aria-label="Look left"
          onClick={() => look(-1)}
        >
          <ChevronLeft className="size-6" />
        </button>
      )}
      {to < 99 && (
        <button
          type="button"
          className="scene-look"
          data-side="right"
          data-marked={marks.some((x) => x > to)}
          aria-label="Look right"
          onClick={() => look(1)}
        >
          <ChevronRight className="size-6" />
        </button>
      )}
    </div>
  );
}

/** The sign over a person or a place: "!" for something waiting, "…" for something to talk about. */
export function SceneMark({ kind }: { kind: "urgent" | "new" | "talk" }) {
  return (
    <span className="scene-mark" data-kind={kind} aria-hidden>
      {kind === "talk" ? "…" : "!"}
    </span>
  );
}
