import { useState } from "react";
import { Button } from "@/components/ui/button";
import { allInvitations, type InvitationResponse } from "../calendar";
import { firstName, money } from "../economy";
import { campaign, type PendingDecision } from "../rules";
import { foresee, TRAVEL_DP, useGame } from "../store";
import { useUi } from "../ui";
import { FaceChoice } from "./FaceChoice";
import { faceOf } from "../faces";
import { Refusal } from "./Refusal";
import { TickBox } from "./TickBox";

const WHEN = ["in the morning", "at midday", "in the afternoon", "in the evening"];

/** What an invitation is about and, once it is time, the answer to it. */
export function InvitationReply({ id }: { id: string }) {
  const g = useGame();
  const [worker, setWorker] = useState("");
  const [overload, setOverload] = useState(false);
  const [notice, setNotice] = useState("");
  const invitation = allInvitations().find((i) => i.id === id);
  if (!invitation) return null;
  const { choices } = invitation;
  const now = invitation.day === g.day && invitation.block === g.block;
  const there = g.location === invitation.location;
  const place = campaign().locations.find((l) => l.id === invitation.location)?.name;
  const planned = g.pending.some((p) => p.eventId === id);
  const answer = (response: InvitationResponse, who?: string): PendingDecision => {
    const choice = choices[response];
    return {
      id: `invitation-${id}`,
      kind: "event",
      eventId: id,
      eventChoice: response,
      source: invitation.title,
      text: choice.text,
      effects: choice.effects,
      contact: invitation.contact,
      contactTrust: choice.contactTrust,
      timeCost: choice.timeCost,
      cashCost: choice.cashCost,
      worker: response === "delegate" ? who : undefined,
      overload: response === "delegate" && overload,
      location: response === "attend" ? invitation.location : undefined,
    };
  };
  const send = (response: InvitationResponse) =>
    setNotice(g.queue(answer(response, worker)) ? "" : useGame.getState().planError);
  const staff = campaign().characters.filter((c) => c.location === "embassy");
  const ask = !!worker && foresee(g, { ...answer("delegate", worker), overload: false }).ask;
  const cost = (response: InvitationResponse, own = choices[response].timeCost) =>
    [own ? `${own} DP` : "", choices[response].cashCost ? money(choices[response].cashCost!) : ""]
      .filter(Boolean)
      .join(" · ") || "free";
  return (
    <div className="grid gap-3">
      <p>{invitation.description}</p>
      {planned ? (
        <p role="status">You have answered. It happens in this part of the day.</p>
      ) : !now ? (
        <p>
          You answer on Day {invitation.day}, {WHEN[invitation.block]}. Going there takes{" "}
          {choices.attend.timeCost} DP, and {TRAVEL_DP} DP for the way. You can also send a
          colleague.
        </p>
      ) : (
        <>
          {there ? (
            <Button className="retro-button cal-act" onClick={() => send("attend")}>
              {choices.attend.label} · {cost("attend")}
            </Button>
          ) : (
            <Button
              className="retro-button cal-act"
              onClick={() =>
                useUi.getState().goTo({ kind: "travel", location: invitation.location })
              }
            >
              Go to {place} · {TRAVEL_DP} DP, then {choices.attend.timeCost} DP there
            </Button>
          )}
          <FaceChoice
            title="Or send somebody"
            value={worker}
            onChange={(who) => {
              setWorker(who);
              setOverload(false);
              setNotice("");
            }}
            faces={staff.map((c) => {
              const { ask: can, error } = foresee(g, answer("delegate", c.id));
              return { ...faceOf(c.id), problem: can ? undefined : error };
            })}
          />
          {ask && (
            <TickBox
              checked={overload}
              onChange={setOverload}
              note="They get tired, and the routine work waits."
            >
              Leave the routine work for this
            </TickBox>
          )}
          {worker && (
            <Button
              className="retro-button cal-act"
              disabled={ask && !overload}
              onClick={() => send("delegate")}
            >
              {choices.delegate.label}: {firstName(worker)} · {cost("delegate")}
            </Button>
          )}
          <Button
            variant="outline"
            className="retro-button cal-act"
            onClick={() => send("decline")}
          >
            {choices.decline.label} · {cost("decline")}
          </Button>
        </>
      )}
      {notice && <Refusal>{notice}</Refusal>}
    </div>
  );
}
