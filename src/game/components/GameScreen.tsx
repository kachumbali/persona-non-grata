import { useEffect, useState } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { blocks } from "../rules";

import { activeChapter } from "../chapters";
import { useGame } from "../store";
import { Portrait } from "./Portrait";
import { WhoIsWho } from "./WhoIsWho";
import { PersonnelFile } from "./PersonnelFile";
import { Debrief } from "./Debrief";
import { CityMap } from "./CityMap";
import { PlaceScene } from "./PlaceScene";
import { BlackBerry } from "./BlackBerry";
import { Meal } from "./Meal";
import { Interruption } from "./Interruption";
import { Crisis } from "./Crisis";
import { PressReview } from "./PressReview";
import { JobSheet } from "./team/JobSheet";
import { Meeting } from "./team/Meeting";
import { Secretary } from "./team/Secretary";
import { TeamScene } from "./team/TeamScene";
import { useSceneOpen } from "./team/use-team";
import { WhatNow } from "./WhatNow";
import type { ActionTarget } from "../next-actions";
import { useUi } from "../ui";
import type { ScreenId } from "../chapters";
import { teamPack, jobs } from "../team";
import { player, trackFor } from "../music";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

export function GameScreen({ onMenu }: { onMenu?: () => void }) {
  const g = useGame();
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [fileOpen, setFileOpen] = useState(false);
  // Whoever has just come from the plane starts in the office, with the team waiting.
  const [view, setView] = useState<"city" | "place">(g.team ? "place" : "city");
  const [reopened, setReopened] = useState(false);
  const [meeting, setMeeting] = useState(false);
  const [job, setJob] = useState<string | null>(null);
  const scene = useSceneOpen();
  const request = useUi((u) => u.request);
  useEffect(() => {
    if (request?.target === "meeting") setMeeting(true);
    else if (request?.target === "job" && request.id) setJob(request.id);
    else if (request?.target === "talk" && request.id) {
      setView("place");
      useGame.getState().selectNpc(request.id);
    } else return;
    useUi.getState().clear();
  }, [request]);
  useEffect(() => {
    if (g.block === 0) g.preparePress();
  }, [g.day, g.block, g.preparePress]);
  const evening = g.block === blocks().length - 1;
  const ended = g.ending !== null;
  useEffect(() => {
    player.want(trackFor({ screen: "play", ended, evening, view, location: g.location }));
  }, [ended, evening, view, g.location]);
  const pressOpen =
    !scene &&
    g.block === 0 &&
    g.pressDay === g.day &&
    // The first morning has enough in it: the press waits on the phone until it is asked for.
    (reopened || (g.day > 1 && g.pressDismissedDay !== g.day));
  const go = (target: ActionTarget) => {
    const ui = useUi.getState();
    switch (target.kind) {
      case "event":
        // The pop-up is reopened by its own red button, which is there once it has been put off.
        document.querySelector<HTMLButtonElement>(".interrupt-badge")?.click();
        return;
      case "fax":
      case "pc":
      case "demarches":
      case "cable":
        setView("place");
        ui.open(target.kind);
        return;
      case "tasks":
        setView("place");
        ui.openTask({ task: target.task, worker: target.worker });
        return;
      case "invite":
        ui.open("invite", target.guest);
        return;
      case "meal":
        ui.sitDown(target.outing);
        return;
      case "travel":
        setView("city");
        ui.open("travel", target.location);
        return;
      case "place":
        setView("place");
        return;
      case "job":
        ui.open("job", target.job);
        return;
      case "evening":
        setView("place");
        g.eveningTalk(target.index);
        return;
      case "talk":
        setView("place");
        g.selectNpc(target.npc);
        return;
      default:
        ui.open(target.kind);
    }
  };
  const follow = useUi((u) => u.follow);
  useEffect(() => {
    if (!follow) return;
    useUi.getState().goTo(null);
    go(follow);
  }, [follow]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = g.character;
  if (!c) return null;
  const chapter = activeChapter().manifest;
  if (g.ending) return <Debrief />;
  return (
    <main className="game-shell retro-game">
      <h1 className="sr-only">Persona Non Grata — {chapter.label}</h1>
      <div className="game-picture">
        {view === "city" ? (
          <CityMap onEnter={() => setView("place")} onCall={() => go({ kind: "event" })} />
        ) : (
          <PlaceScene onLeave={() => setView("city")} />
        )}
        <WhatNow onGo={go} />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="game-menu" aria-label="Menu">
              <Portrait portrait={c.portrait} size={27} />
              <Menu className="size-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>
              {c.title} {c.name}
              <span className="block text-xs font-normal">{chapter.playerRank}</span>
            </DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => setFileOpen(true)}>Personnel file</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setPeopleOpen(true)}>Who is who</DropdownMenuItem>
            {onMenu && <DropdownMenuItem onSelect={onMenu}>Main menu</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
        {!scene && !meeting && (
          <Secretary screen={view === "city" ? "town" : (g.location as ScreenId)} view={view} />
        )}
        <TeamScene />
        <Meal />
      </div>
      <BlackBerry onOpenPress={() => setReopened(true)} />

      {meeting && <Meeting onClose={() => setMeeting(false)} />}
      {job && g.team && jobs(teamPack(), g.team).some((item) => item.id === job) && (
        <JobSheet id={job} onClose={() => setJob(null)} />
      )}
      <Dialog open={fileOpen} onOpenChange={setFileOpen}>
        <DialogContent className="max-h-[85dvh] max-w-[calc(100vw-1rem)] overflow-y-auto bg-card sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Personnel file</DialogTitle>
            <DialogDescription>Your current personnel record.</DialogDescription>
          </DialogHeader>
          <PersonnelFile />
        </DialogContent>
      </Dialog>
      <Dialog open={peopleOpen} onOpenChange={setPeopleOpen}>
        <DialogContent className="max-h-[85dvh] max-w-[calc(100vw-1rem)] overflow-y-auto bg-card sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Who is who</DialogTitle>
            <DialogDescription>Your notebook of people and their relationships.</DialogDescription>
          </DialogHeader>
          <WhoIsWho />
        </DialogContent>
      </Dialog>
      {pressOpen && (
        <PressReview
          onClose={() => {
            g.dismissPress();
            setReopened(false);
          }}
        />
      )}
      {!pressOpen && !scene && !meeting && <Interruption />}
      {!pressOpen && !scene && !meeting && <Crisis />}
    </main>
  );
}
