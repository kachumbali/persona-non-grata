import { activeChapter } from "../chapters";
import { pairKey, campaign, rememberedStories } from "../rules";
import { npcTraits, relationshipState } from "../relationships";
import { awayText, hoursText, isPresent, presentAt } from "../presence";
import { useGame } from "../store";
import { Portrait } from "./Portrait";

/** The player's notebook contains only what they have discovered. */
export function WhoIsWho() {
  const g = useGame();
  const people = campaign().characters.filter((c) => g.metPeople.includes(c.id));
  const remembered = rememberedStories(
    g.day,
    g.completedEvents,
    g.storyOutcomes,
    g.storyFlags,
    g.storyFlagDays,
  );
  return (
    <section aria-label="Who is who" className="space-y-4 text-sm">
      <p className="text-muted-foreground">
        Your notebook records only people you have met, where to find them and what you have
        learned. Trust can change greetings, practical help and willingness to accept assignments.
      </p>
      {remembered.length > 0 && (
        <section className="border border-border bg-muted p-2" aria-label="Remembered choices">
          <h3 className="font-bold text-lg">Remembered choices</h3>
          <p className="mb-2 text-muted-foreground">
            These people are acting on what you told them. Follow up at the named place.
          </p>
          <ul className="space-y-1">
            {remembered.map(({ event, availableDay, ready }) => {
              const person = campaign().characters.find((c) => c.id === event.npc);
              const place = campaign().locations.find((l) => l.id === event.location);
              const queued = g.pending.some((p) => p.eventId === event.id);
              return (
                <li key={event.id}>
                  <strong>{person?.name ?? event.npc}</strong> · {event.title} ·{" "}
                  {ready
                    ? `Waiting at ${place?.name ?? event.location}`
                    : `From Day ${availableDay} at ${place?.name ?? event.location}`}
                  {ready && !isPresent(event.npc, g.block)
                    ? ` (${awayText(event.npc, g.block)})`
                    : ""}
                  {queued ? " · response scheduled" : ""}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {!people.length && (
        <p>You have not met anyone yet. Visit a place and speak to someone to start the file.</p>
      )}
      {campaign()
        .locations.filter((l) => people.some((p) => p.location === l.id))
        .map((place) => (
          <section key={place.id}>
            <h3 className="font-bold text-lg">{place.name}</h3>
            <ul className="space-y-2">
              {people
                .filter((p) => p.location === place.id)
                .map((person) => {
                  const known = g.discoveredTraits[person.id] ?? [];
                  const ties = activeChapter().manifest.startRelationships.filter(
                    (r) => r.a === person.id || r.b === person.id,
                  );
                  return (
                    <li key={person.id} className="flex gap-3 border border-border bg-muted p-2">
                      <Portrait portrait={person.portrait} size={40} />
                      <div className="min-w-0">
                        <strong>{person.name}</strong>
                        {person.bio && <p className="italic">{person.bio}</p>}
                        <p>
                          {person.role} · {relationshipState(g.colleagues[person.id]?.trust ?? 50)}
                        </p>
                        <p>
                          Find: {place.name}, {hoursText(person)}.{" "}
                          {presentAt(person, g.block)
                            ? "In now."
                            : `Not in now: ${awayText(person.id, g.block)}.`}
                        </p>
                        <p>
                          Traits:{" "}
                          {person.traits
                            .map((id) =>
                              known.includes(id)
                                ? (npcTraits.find((t) => t.id === id)?.name ?? id)
                                : "?",
                            )
                            .join(", ")}
                        </p>
                        <p>Wants: {known.length === person.traits.length ? person.wants : "?"}</p>
                        <p>
                          Favours: owes you {g.favours.owedToYou[person.id] ?? 0} · you owe{" "}
                          {g.favours.youOwe[person.id] ?? 0}
                        </p>
                        <ul>
                          {ties.map((t) => {
                            const other = t.a === person.id ? t.b : t.a;
                            const key = pairKey(person.id, other);
                            const name =
                              campaign().characters.find((c) => c.id === other)?.name ?? other;
                            return (
                              <li key={key}>
                                {name}:{" "}
                                {g.knownRelationships.includes(key)
                                  ? `${relationshipState(g.relationships[key] ?? 50)}${t.tags?.length ? ` · ${t.tags.join(", ")}` : ""}`
                                  : "?"}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
    </section>
  );
}
