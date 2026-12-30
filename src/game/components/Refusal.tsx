import { useEffect, useRef, type ReactNode } from "react";

/** Why something cannot be done. It moves into sight, because a click without an answer looks broken. */
export function Refusal({ children }: { children: ReactNode }) {
  const box = useRef<HTMLParagraphElement>(null);
  useEffect(() => box.current?.scrollIntoView?.({ block: "nearest" }), [children]);
  return (
    <p ref={box} role="alert" className="refusal">
      {children}
    </p>
  );
}
