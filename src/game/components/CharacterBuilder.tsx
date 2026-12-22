import { useState } from "react";
import { Button } from "@/components/ui/button";
import bg from "../data/backgrounds.json";
import portraits from "../data/portraits.json";
import surnames from "../data/surnames.json";
import { computeStats, pointsLeft, TRAITS, TRAIT_POINTS } from "../rules";
import { activeChapter } from "../chapters";
import { startCareer } from "../saves";
import { playerCapacity } from "../economy";
import { STAT_LABELS } from "../personnel";
import { Portrait } from "./Portrait";

const TITLES = ["Mr", "Ms", "Mx", "Dr", "His Excellency (pending)", "Her Excellency (pending)"];
const rand = (n: number) => Math.floor(Math.random() * n);
const pick = <T,>(items: readonly T[]) => items[rand(items.length)]!;
const isFlaw = (id: string) => (TRAITS.find((t) => t.id === id)?.cost ?? 0) < 0;
/** One flaw and one other trait the points allow: a file that is always accepted. */
const draftTraits = () => {
  const flaw = pick(TRAITS.filter((t) => t.cost < 0)).id;
  const others = TRAITS.filter((t) => t.cost >= 0 && pointsLeft([flaw, t.id]) >= 0);
  return others.length ? [flaw, pick(others).id] : [flaw];
};

export function CharacterBuilder() {
  const chapter = activeChapter().manifest;
  const [title, setTitle] = useState<string>("Mr");
  const [name, setName] = useState("");
  const [portrait, setPortrait] = useState(portraits[0]!.id);
  const [filter, setFilter] = useState<"all" | "female" | "male">("all");
  const [slots, setSlots] = useState<[number, number, number]>([0, 0, 0]);
  const [traits, setTraits] = useState<string[]>([]);
  const [languages, setLanguages] = useState<Record<string, number>>({
    english: 2,
    french: 2,
    german: 0,
  });
  const languageValues = Object.values(languages);
  const validLanguages =
    languageValues.filter((value) => value > 0).length === 2 &&
    languageValues.reduce((a, b) => a + b, 0) === 4;
  const left = pointsLeft(traits);
  const stats = computeStats(traits);
  const bio = `${bg.origin[slots[0]]}, ${bg.misstep[slots[1]]}. ${bg.reason[slots[2]]}`;
  const toggle = (id: string) =>
    setTraits((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
  const hasFlaw = traits.some(isFlaw);
  const canStart =
    name.trim().length > 0 && left >= 0 && hasFlaw && traits.length <= 4 && validLanguages;

  const accept = () =>
    startCareer(
      {
        title,
        name: name.trim(),
        portrait,
        bio,
        traits,
        languages: { bellaluxian: 3, ...languages },
      },
      { origin: slots[0], misstep: slots[1], reason: slots[2] },
    );
  const [drafted, setDrafted] = useState(false);
  const letPersonnelDecide = () => {
    const face = pick(portraits.filter((item) => !("reservedFor" in item)));
    setTitle(pick(["Mx", "Dr"]));
    setName(pick(surnames));
    setPortrait(face.id);
    setSlots([rand(8), rand(8), rand(8)]);
    setTraits(draftTraits());
    setLanguages(
      pick([
        { english: 2, french: 2, german: 0 },
        { english: 3, french: 0, german: 1 },
        { english: 1, french: 3, german: 0 },
        { english: 2, french: 0, german: 2 },
      ]),
    );
    setDrafted(true);
  };

  return (
    <main className="mx-auto retro-desktop px-3 py-6 sm:px-6">
      <header className="mb-5 text-center">
        <p className="font-mono text-lg uppercase text-primary-foreground">
          Republic of Bellaluxe · Ministry of Foreign Affairs · Form PNG-1
        </p>
        <h1 className="game-logo mt-1">Persona Non Grata</h1>
        <p className="mt-1 font-mono text-2xl text-primary-foreground">
          {chapter.label} · {chapter.title}
        </p>
      </header>

      <div className="retro-builder">
        <div className="retro-titlebar">Personnel Department · New posting</div>
        <div className="retro-builder-body">
          <div className="col-span-full flex flex-wrap items-center gap-3 border-b-2 border-border p-4 text-sm">
            <p className="min-w-48 flex-1">
              The Ambassador is away. Choose the deputy Capital is sending, flaw included.
            </p>
            <Button variant="outline" onClick={letPersonnelDecide}>
              Let Personnel decide
            </Button>
            {drafted && canStart && (
              <div className="flex w-full flex-wrap items-center gap-3" role="status">
                <Portrait portrait={portrait} size={54} />
                <p className="min-w-48 flex-1">
                  <b>
                    {title} {name}
                  </b>
                  <span className="block">
                    {traits.map((id) => TRAITS.find((t) => t.id === id)?.name).join(" · ")}
                  </span>
                </p>
                <Button onClick={accept}>Send them</Button>
              </div>
            )}
          </div>
          <section className="paper p-5">
            <h2 className="retro-section-heading mb-4 font-bold">1. Identity</h2>
            <div className="identity-fields gap-2">
              <select
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded border border-input bg-background px-2 py-2 text-sm"
              >
                {TITLES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Surname"
                maxLength={30}
                className="flex-1 rounded border border-input bg-background px-3 py-2 font-mono text-sm"
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-2" aria-label="Portrait filters">
              {(
                [
                  ["all", "All"],
                  ["female", "Women"],
                  ["male", "Men"],
                ] as const
              ).map(([value, label]) => (
                <Button
                  key={value}
                  variant="outline"
                  size="sm"
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {label}
                </Button>
              ))}
            </div>
            <div
              className="mt-2 grid max-h-80 grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-2 overflow-y-auto"
              aria-label="Choose a portrait"
            >
              {portraits
                .filter(
                  (item) =>
                    !("reservedFor" in item) && (filter === "all" || item.gender === filter),
                )
                .map((item) => (
                  <Button
                    key={item.id}
                    variant="ghost"
                    aria-label={`Select portrait ${item.id}`}
                    aria-pressed={portrait === item.id}
                    onClick={() => setPortrait(item.id)}
                    className="portrait-choice"
                  >
                    <Portrait portrait={item.id} size={96} />
                  </Button>
                ))}
            </div>

            <h2 className="retro-section-heading mb-3 mt-6 font-bold">2. Background</h2>
            {(["origin", "misstep", "reason"] as const).map((k, i) => (
              <select
                key={k}
                value={slots[i]}
                onChange={(e) =>
                  setSlots(
                    (s) =>
                      s.map((v, j) => (j === i ? +e.target.value : v)) as [number, number, number],
                  )
                }
                className="mb-2 w-full rounded border border-input bg-background px-2 py-2 text-sm"
              >
                {bg[k].map((o, j) => (
                  <option key={j} value={j}>
                    {o}
                  </option>
                ))}
              </select>
            ))}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSlots([rand(8), rand(8), rand(8)])}
            >
              Randomise
            </Button>
            <p className="mt-3 border-l-2 border-accent pl-3 font-serif text-sm italic">{bio}</p>
          </section>

          <section className="paper p-5">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="retro-section-heading font-bold">3. Traits</h2>
              <span
                className={`font-mono text-sm ${left < 0 ? "text-destructive" : "text-muted-foreground"}`}
              >
                {left} / {TRAIT_POINTS} points left
              </span>
            </div>
            <div className="space-y-1.5">
              {TRAITS.map((t) => {
                const on = traits.includes(t.id);
                return (
                  <Button
                    key={t.id}
                    variant="ghost"
                    aria-pressed={on}
                    onClick={() => toggle(t.id)}
                    disabled={!on && traits.length >= 4}
                    className="retro-trait w-full gap-3 px-3 py-2 text-sm"
                  >
                    <span
                      className={`mt-0.5 w-7 shrink-0 font-mono text-xs ${t.cost > 0 ? "text-primary" : t.cost < 0 ? "text-destructive" : "text-muted-foreground"}`}
                    >
                      {t.cost > 0 ? `−${t.cost}` : t.cost < 0 ? `+${-t.cost}` : "0"}
                    </span>
                    <span>
                      <b>{t.name}</b> <span className="text-muted-foreground">— {t.desc}</span>
                      {on && <span className="block text-xs">{t.plays}</span>}
                    </span>
                  </Button>
                );
              })}
            </div>
            <h2 className="retro-section-heading mb-2 mt-5 font-bold">Languages</h2>
            <p className="text-sm">
              Bellaluxian: 3 (native). Choose two languages and distribute four points between them.
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(["english", "french", "german"] as const).map((id) => (
                <label key={id} className="text-sm capitalize">
                  {id}
                  <select
                    aria-label={`${id} language level`}
                    className="mt-1 w-full border border-input bg-muted p-1"
                    value={languages[id]}
                    onChange={(event) =>
                      setLanguages({ ...languages, [id]: Number(event.target.value) })
                    }
                  >
                    {[0, 1, 2, 3].map((level) => (
                      <option key={level} value={level}>
                        {level}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            {!validLanguages && (
              <p className="text-sm text-destructive">
                Choose exactly two languages and four points in total.
              </p>
            )}
            <h2 className="retro-section-heading mb-2 mt-5 font-bold">Stats</h2>
            <p className="mb-2 text-sm">
              Time per block: {playerCapacity({ traits }, 80, 75, 0).total} DP. Stamina changes it.
            </p>
            <dl className="stats-grid grid gap-x-4 gap-y-1 font-mono">
              {(Object.keys(STAT_LABELS) as (keyof typeof STAT_LABELS)[]).map((k) => (
                <div key={k} className="flex justify-between">
                  <dt>{STAT_LABELS[k]}</dt>
                  <dd>
                    {"■".repeat(stats[k])}
                    <span className="text-muted-foreground">
                      {"□".repeat(Math.max(0, 6 - stats[k]))}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <div className="retro-status flex flex-wrap items-center justify-between gap-3">
          <Button size="lg" disabled={!canStart} onClick={accept}>
            Accept posting · 15 working days
          </Button>
          {!canStart && (
            <p className="mt-2 text-xs text-muted-foreground">
              {!validLanguages
                ? "Choose exactly two languages and four language points."
                : !name.trim()
                  ? "The form requires a surname."
                  : !hasFlaw
                    ? "Choose at least one flaw; you may take up to four traits."
                    : left < 0
                      ? "Too many advantages for your points."
                      : "Choose no more than four traits."}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
