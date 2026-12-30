import { useMemo } from "react";
import { activeChapter } from "../../chapters";
import { useGame } from "../../store";
import { teamPack } from "../../team";
import { secretaryOf } from "../../secretary";
import { useUi } from "../../ui";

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

/** A scene is on the screen, of the team or at a table; faxes are read in their own window. */
export function useSceneOpen(): boolean {
  const team = useGame((s) => !!s.team?.play.now && s.team.play.phase !== "fax");
  const table = useUi((u) => u.table !== null);
  return team || table;
}
/** The open scene is one of the team's. */
export const useTeamSceneOpen = (): boolean =>
  useGame((s) => !!s.team?.play.now && s.team.play.phase !== "fax");
