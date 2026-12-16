import { Button } from "@/components/ui/button";
import type { HospitalityChoice } from "../chapters/types";
import type { HospitalitySceneView } from "../rules";
import { Portrait } from "./Portrait";

interface HospitalitySceneProps {
  view: HospitalitySceneView;
  name: string;
  portrait: string;
  dp: number;
  cost: string;
  result?: string | undefined;
  onChoose: (choice: HospitalityChoice) => void;
}

/** An authored exchange included in the social outing already being planned. */
export function HospitalityScene({
  view,
  name,
  portrait,
  dp,
  cost,
  result,
  onChoose,
}: HospitalitySceneProps) {
  const { scene } = view;
  return (
    <div className="mt-3 border border-border bg-muted p-3" aria-label={`${name}: ${scene.title}`}>
      <div className="flex items-start gap-3">
        <div className="shrink-0">
          <Portrait portrait={portrait} size={72} />
        </div>
        <div className="min-w-0">
          <h4 className="text-lg">{scene.title}</h4>
          <p className="text-xs text-muted-foreground">
            {scene.stage === "followup" ? `${name} remembers your last outing. ` : ""}
            Choose a reply to schedule the outing · {dp} DP · {cost}. Talking adds no DP.
          </p>
        </div>
      </div>
      <p className="mt-3 text-sm italic text-muted-foreground">{view.context}</p>
      <p className="my-2 font-serif">“{view.text}”</p>
      <div className="flex flex-col gap-2">
        {scene.choices.map((choice) => (
          <Button
            key={choice.id}
            variant="outline"
            className="h-auto justify-start whitespace-normal py-2 text-left"
            onClick={() => onChoose(choice)}
          >
            ▸ {choice.label}
          </Button>
        ))}
      </div>
      {result && (
        <div className="mt-3 border-t border-border pt-2 text-sm" role="status">
          <strong>Your scheduled reply:</strong> {result} The outing resolves at the end of this
          block.
        </div>
      )}
    </div>
  );
}
