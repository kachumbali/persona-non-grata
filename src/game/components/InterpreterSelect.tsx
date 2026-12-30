import { FaceChoice } from "./FaceChoice";
import { faceOf } from "../faces";

/** A colleague's interpreting competes with their normal staff capacity. */
export function InterpreterSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <FaceChoice
      title="You do not speak the language. Who interprets?"
      value={value}
      onChange={(id) => onChange(id === value ? "" : id)}
      faces={["sola", "anselm", "maxim"].map((id) => ({ ...faceOf(id), note: "Costs 1 point" }))}
    />
  );
}
