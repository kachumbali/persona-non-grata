/**
 * The player's secretary, a man or a woman by chance, who explains every screen, calls and sends
 * texts. Pure; the words are in the chapter's secretary.json.
 */
import type { SecretaryData, SecretaryPerson } from "./chapters/types";
import { faxes, openJobs, talks, type Team } from "./team";
import type { DispatchPack } from "./dispatch/types";
import type { Cable } from "./cables";

export interface PhoneText {
  day: number;
  block: number;
  text: string;
}

/** `chance` is a number from 0 to 1. */
export const pickSecretary = (data: SecretaryData, chance: number): string =>
  data.people[Math.min(data.people.length - 1, Math.floor(chance * data.people.length))]!.id;

export function secretaryOf(
  data: SecretaryData,
  id: string,
  playerPortrait: string | undefined,
): SecretaryPerson {
  const person = data.people.find((p) => p.id === id) ?? data.people[0]!;
  return person.portrait === playerPortrait ? { ...person, portrait: person.spare } : person;
}

export const fill = (text: string, values: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (all, key: string) => String(values[key] ?? all));

/** “a”, “a and b”, “a, b and c”. */
export const listed = (names: string[]): string =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

const quoted = (names: string[]) => listed(names.map((name) => `“${name}”`));

/** What the secretary writes when a part of the day begins: at most three short texts. */
export function blockTexts(
  data: SecretaryData,
  pack: DispatchPack,
  team: Team,
  block: number,
  news: { lapsed: string[]; found: Cable[]; cableToday: boolean },
): string[] {
  const { texts } = data;
  const lines: string[] = [];
  if (news.found.length)
    lines.push(fill(texts.found, { list: news.found.map((c) => c.title).join("”, “") }));
  if (news.lapsed.length) lines.push(fill(texts.lapsed, { list: news.lapsed.join("”, “") }));
  if (block === 0) {
    const papers = faxes(pack, team).map((f) => `“${f.subject}”${f.secret ? " (secret)" : ""}`);
    if (papers.length) lines.push(fill(texts.faxes, { list: listed(papers) }));
  }
  if (block === 1 || block === 2) {
    const open = openJobs(pack, team, block).filter((job) => !job.who);
    if (open.length) lines.push(fill(texts.open, { list: quoted(open.map((job) => job.title)) }));
  }
  const waiting = talks(pack, team, block).map(({ who }) => pack.people[who]!.name);
  if (waiting.length) lines.push(fill(texts.talks, { list: listed(waiting) }));
  if (block === 3 && !waiting.length && !news.cableToday) lines.push(texts.cable);
  return lines;
}
