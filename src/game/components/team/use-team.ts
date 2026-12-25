import { useMemo } from "react";
import { activeChapter } from "../../chapters";
import { useGame } from "../../store";
import { teamPack } from "../../team";
import { secretaryOf } from "../../secretary";

/** The content of the team's jobs with the saved state, or null in games without them. */
export function useTeam() {
  const team = useGame((s) => s.team);
  const chapter = useGame((s) => s.chapterId);
  const pack = useMemo(() => (activeChapter().dispatch && chapter ? teamPack() : null), [chapter]);
  return team && pack ? { team, pack, game: team.play } : null;
}

/** The player's secretary with the texts of this chapter, or null. */
export function useSecretary() {
  const id = useGame((s) => s.secretary);
  const portrait = useGame((s) => s.character?.portrait);
  const data = activeChapter().secretary;
  if (!data) return null;
  const person = secretaryOf(data, id, portrait);
  return { data, person, first: person.name.split(" ")[0]! };
}

/** The open scene of the team is on the screen; faxes are read in their own window. */
export const useSceneOpen = (): boolean =>
  useGame((s) => !!s.team?.play.now && s.team.play.phase !== "fax");
