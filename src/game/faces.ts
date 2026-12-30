import { firstName } from "./economy";
import { campaign } from "./rules";

/** Somebody who can be chosen by their face. */
export interface Face {
  id: string;
  name: string;
  portrait: string;
  note?: string | undefined;
  /** Why this one cannot be chosen. */
  problem?: string | undefined;
}

export const faceOf = (id: string): Face => ({
  id,
  name: firstName(id),
  portrait: campaign().characters.find((c) => c.id === id)?.portrait ?? "",
});
