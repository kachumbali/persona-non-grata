import { useState } from "react";
import { BedDouble, GraduationCap, UserPlus, Utensils } from "lucide-react";
import { Button } from "@/components/ui/button";
import { activeChapter } from "../chapters";
import { PLACE_BLOCKS } from "../chapters/types";
import { money } from "../economy";
import { mealName, outingTime } from "../invites";
import { blocks, campaign, hospitalityCost, type PendingDecision } from "../rules";
import { useGame } from "../store";
import { useUi } from "../ui";
import { Refusal } from "./Refusal";

/** What the player can put into the present part of the day for themselves, or with company. */
export function OwnTime({ onDone }: { onDone: (id: string) => void }) {
  const g = useGame();
  const [notice, setNotice] = useState("");
  const [language, setLanguage] = useState("host");
  const block = blocks()[g.block]!;
  const host = activeChapter().manifest.hostLanguage;
  const add = (decision: PendingDecision) => {
    if (g.queue(decision)) onDone(decision.id);
    else setNotice(useGame.getState().planError);
  };
  const meal = mealName(g.block);
  const places = campaign().venues.filter(
    (v) =>
      v.open.includes(PLACE_BLOCKS[g.block]!) && (v.guests !== "staff" || g.location === "embassy"),
  );
  return (
    <div className="grid gap-3">
      <Button
        className="retro-button cal-act"
        onClick={() => useUi.getState().goTo({ kind: "invite" })}
      >
        <UserPlus className="size-5" /> Invite somebody · by call or text
      </Button>
      <Button
        className="retro-button cal-act"
        onClick={() =>
          add({
            id: "rest",
            kind: "work",
            timeCost: 1,
            source: "Personal time",
            text: "A quiet break restores your energy and composure.",
            effects: { sanity: 2 },
            energy: 20,
            composure: 15,
          })
        }
      >
        <BedDouble className="size-5" /> Take a break · 1 DP
      </Button>
      <div role="group" aria-label={`Have ${meal} alone`} className="grid gap-2">
        {places.map((v) => {
          const time = outingTime(g, v.id);
          const cash = hospitalityCost(v.id, 0, g.block);
          return (
            <Button
              key={v.id}
              variant="outline"
              className="retro-button cal-act"
              aria-label={`Eat alone: ${v.name} · ${time} DP · ${money(cash)}`}
              onClick={() =>
                add({
                  id: "social",
                  kind: "social",
                  source: block.social,
                  text: `${block.social} alone. Some welcome quiet.`,
                  effects: {},
                  cashCost: cash,
                  timeCost: time,
                  venue: v.id,
                  trust: 0,
                  energy: g.block === 1 || g.block === 3 ? 12 : 5,
                  composure: 8,
                })
              }
            >
              <Utensils className="size-5" /> {meal[0]!.toUpperCase() + meal.slice(1)} alone:{" "}
              {v.name} · {time} DP · {money(cash)}
            </Button>
          );
        })}
      </div>
      {host && (
        <div role="group" aria-label="Language lesson" className="grid gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <strong>Learn</strong>
            {[
              ["host", host.name],
              ["communique", "Communiqué"],
            ].map(([id, name]) => (
              <Button
                key={id}
                variant="outline"
                className="retro-button cal-toggle"
                aria-pressed={language === id}
                onClick={() => setLanguage(id!)}
              >
                {name}
              </Button>
            ))}
          </div>
          {(host.teachers ?? [])
            .filter((teacher) => teacher.id !== "fixer")
            .map((teacher) => (
              <Button
                key={teacher.id}
                variant="outline"
                className="retro-button cal-act"
                onClick={() =>
                  add({
                    id: "language-lesson",
                    kind: "dialogue",
                    source: `Language lesson with ${teacher.name}`,
                    text: `You study ${language === "host" ? host.name : "Communiqué"}.`,
                    effects: {},
                    timeCost: 1,
                    worker: teacher.character,
                    trust: teacher.character ? 1 : undefined,
                    languageLesson: teacher.id,
                    lessonLanguage: language === "host" ? host.id : language,
                  })
                }
              >
                <GraduationCap className="size-5" /> Lesson with {teacher.name} · 1 DP
                {teacher.fee ? ` · ${money(teacher.fee)} of your own` : ""}
              </Button>
            ))}
        </div>
      )}
      {notice && <Refusal>{notice}</Refusal>}
    </div>
  );
}
