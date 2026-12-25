import { useState } from "react";
import { Users } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { activeChapter } from "../chapters";
import { PLACE_BLOCKS, type CampaignCharacter } from "../chapters/types";
import { firstName } from "../economy";
import { absentFrom, awayText, nowPhrase } from "../presence";
import { relationshipState } from "../relationships";
import { campaign, pairKey, type StoryEvent } from "../rules";
import { useGame } from "../store";
import { staffState } from "../staff";
import { characterOf, outside, peopleHere, teamPack } from "../team";
import { StaffPoints } from "./StaffPoints";
import { Portrait } from "./Portrait";

/** Everybody in the building, who is out until when, and what the place is for. */
export function PeopleHere({ business }: { business: StoryEvent[] }) {
  const g = useGame();
  const [open, setOpen] = useState(false);
  const place = campaign().locations.find((l) => l.id === g.location);
  const people = peopleHere(g);
  const onJobs = g.team ? outside(teamPack(), g.team).map(characterOf) : [];
  const working = campaign().characters.filter(
    (c) => c.location === g.location && onJobs.includes(c.id),
  );
  const absent = absentFrom(g.location, g.block);
  const atEu = g.location === "eu";
  const representation = activeChapter().euRepresentation;
  const atmosphere = place?.atmosphere?.[PLACE_BLOCKS[g.block] ?? "morning"];
  const notes = (person: CampaignCharacter) =>
    [
      (g.favours.owedToYou[person.id] ?? 0) > 0 && "owes you a favour",
      (g.favours.youOwe[person.id] ?? 0) > 0 && "you owe a favour",
      relationshipState(g.colleagues[person.id]?.trust ?? 50) === "feud" && "at odds with you",
      ...campaign()
        .characters.filter(
          (other) =>
            other.id !== person.id &&
            relationshipState(g.relationships[pairKey(person.id, other.id)] ?? 50) === "feud",
        )
        .map((other) => `at odds with ${firstName(other.id)}`),
    ].filter(Boolean);
  return (
    <>
      <button type="button" className="scene-people-button" onClick={() => setOpen(true)}>
        <Users className="size-4" aria-hidden />
        <span className="sr-only">Everyone here: </span>
        {people.length}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] max-w-[calc(100vw-1rem)] overflow-y-auto bg-card sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{place?.name}</DialogTitle>
            <DialogDescription>{atmosphere || place?.description}</DialogDescription>
          </DialogHeader>
          {people.length > 0 ? (
            <section aria-label={atEu ? "EU representatives present" : "People here"}>
              <div className="grid gap-2 sm:grid-cols-2">
                {people.map((person) => {
                  const staff = staffState(g, person.id);
                  return (
                    <button
                      key={person.id}
                      type="button"
                      className="flex items-center gap-2 border border-border bg-muted p-2 text-left hover:bg-accent focus-visible:outline-2 focus-visible:outline-accent"
                      aria-label={`Talk to ${person.name}`}
                      onClick={() => {
                        setOpen(false);
                        g.selectNpc(person.id);
                      }}
                    >
                      <Portrait portrait={person.portrait} size={40} />
                      <span>
                        <strong className="block text-sm">{person.name}</strong>
                        <span className="block text-xs">
                          {(atEu && representation[person.id]) || person.role}
                        </span>
                        {notes(person).length > 0 && (
                          <span className="block text-xs text-destructive">
                            {notes(person).join(" · ")}
                          </span>
                        )}
                        {staff && <StaffPoints state={staff} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : (
            <p className="font-bold">Nobody is here {nowPhrase(g.block)}.</p>
          )}
          {business.length > 0 && (
            <ul className="text-sm" aria-label="Business for you here">
              {business.map((lead) => {
                const out = absent.some((c) => c.id === lead.npc);
                const name = campaign().characters.find((c) => c.id === lead.npc)?.name;
                return (
                  <li key={lead.id}>
                    <strong>{name}</strong> has business with you ({lead.title})
                    {out ? `: ${awayText(lead.npc, g.block)}` : ""}.
                  </li>
                );
              })}
            </ul>
          )}
          {absent.length > 0 && (
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">Not here now:</strong>{" "}
              {absent.map((c) => `${c.name} (${awayText(c.id, g.block)})`).join("; ")}.
            </p>
          )}
          {working.length > 0 && (
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">Out on a job:</strong>{" "}
              {working.map((c) => c.name).join(", ")}.
            </p>
          )}
          {atEu && (
            <p className="text-xs text-muted-foreground">
              Not every EU mission is resident here. Representation of an absent mission applies
              only where explicitly stated.
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
