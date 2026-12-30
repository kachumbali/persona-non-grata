import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Portrait } from "./Portrait";

/** Somebody speaks: a large face on the left, what they say and the answers beside it. */
export function TalkSheet({
  portrait,
  title,
  subtitle,
  children,
}: {
  portrait?: string | undefined;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
}) {
  return (
    <DialogContent className="talk-sheet text-card-foreground">
      <div className="talk-who">
        {portrait && <Portrait portrait={portrait} size={168} />}
        <div className="min-w-0">
          <DialogTitle className="talk-name">{title}</DialogTitle>
          {subtitle && <p className="text-xs">{subtitle}</p>}
        </div>
      </div>
      <div className="talk-body">{children}</div>
    </DialogContent>
  );
}

/** One answer. What it costs in time is drawn as diamonds; the words stay for screen readers. */
export function Answer({
  dp,
  helper,
  extra,
  children,
  ...button
}: {
  dp: number;
  /** The colleague who has work to do after this answer, by first name. It takes one of their points. */
  helper?: string | undefined;
  /** Any other cost, in words: money, or a colleague's time. */
  extra?: string | undefined;
  children: ReactNode;
  disabled?: boolean;
  onClick: () => void;
  "aria-describedby"?: string | undefined;
}) {
  return (
    <Button variant="outline" className="talk-answer" {...button}>
      <span>
        <span className="sr-only">▸ </span>
        {children}
        {extra}
        <span className="sr-only">{` · ${dp ? `${dp} DP` : helper ? `Free for you, 1 point of ${helper}` : "Free"}`}</span>
      </span>
      {helper && (
        <span className="talk-cost" aria-hidden title={`Takes one of ${helper}’s points`}>
          <span className="talk-helper">{helper}</span>
          <span className="hud-gem" data-on />
        </span>
      )}
      {dp > 0 && (
        <span className="talk-cost" aria-hidden title={`${dp} DP`}>
          {Array.from({ length: dp }, (_, i) => (
            <span key={i} className="hud-gem" data-on />
          ))}
        </span>
      )}
    </Button>
  );
}
