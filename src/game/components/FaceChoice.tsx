import { useId } from "react";
import type { Face } from "../faces";
import { staffState } from "../staff";
import { useGame } from "../store";
import { Portrait } from "./Portrait";
import { StaffPoints } from "./StaffPoints";
import "./choices.css";

/** Choose one person by their face, with the points they have left. Never a list to scroll. */
export function FaceChoice({
  title,
  faces,
  value,
  onChange,
}: {
  title: string;
  faces: Face[];
  value: string;
  onChange: (id: string) => void;
}) {
  const g = useGame();
  const label = useId();
  return (
    <div role="group" aria-labelledby={label} className="choice">
      <h4 id={label}>{title}</h4>
      <div className="face-choice">
        {faces.map((face) => {
          const state = staffState(g, face.id);
          return (
            <button
              key={face.id}
              type="button"
              className="face"
              aria-pressed={value === face.id}
              disabled={!!face.problem}
              onClick={() => onChange(face.id)}
            >
              <span aria-hidden>
                <Portrait portrait={face.portrait} size={48} />
              </span>
              <strong>{face.name}</strong>
              {face.problem ? (
                <span className="face-note">{face.problem}</span>
              ) : (
                <>
                  {state && <StaffPoints state={state} />}
                  {face.note && <span className="face-note">{face.note}</span>}
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
