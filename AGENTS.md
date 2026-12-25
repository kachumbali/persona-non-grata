<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Chapter content and constants live in src/game/chapters/<id>/ (chapter.json plus the content JSON); rules read the active chapter via activeChapter(), never a module-level constant. Career-level data (traits, backgrounds, portraits) stays in src/game/data.
- Game content is JSON so it can be extended without code; rules are pure TS in src/game/rules.ts (tested), state in a persisted zustand store.
- Embassy locations and personnel live in the chapter's embassy.json; scene modules render a voxel diorama and nearest-filtered pixel sprites without changing gameplay rules.
- Embassy rendering uses CSS semantic palette tokens, a demand-rendered orthographic Canvas, and data-scene-ready on its wrapper so visual checks can wait for a drawn frame.

- Player portraits use bundled low-resolution raster assets with nearest-neighbour display; the retro interface is themed centrally through semantic CSS tokens and shared button bevels so gameplay rules remain separate from presentation.
- Record actual before/after goodwill values for every resolved decision or missed instruction; confirmed visit requirements come from JSON outcomes so the dashboard and endings share one source of truth. A mission task is a chain of steps defined in chapter.json (`missionSteps`, `setbacks`; pure helpers in src/game/mission.ts); `visit[task]` stays true only when its last step is done, the step progress is `missionSteps` in the saved posting, step cash is drawn from `economy.missionReserve`, and the last day of a chapter is played (the ending is decided when its final block resolves).
- Every dialogue reply leaves a consequence (groundwork.ts, aftermath.ts, `aftermaths.json`), finished topics never repeat, and the store, not the screen, decides the DP discount; see docs/WRITING_GUIDE.md.
- Scheduled blocks replace the live clock: queue decisions in the persisted store and resolve once on advance; NPCs, venues, dialogue and story episodes are authored in campaign JSON, with pure scheduling/social rules in rules.ts.
- Keep campaign money and capacity validation in browser-safe pure economy helpers, separate from clamped goodwill/needs; validate complete replacement plans atomically before committing so failed edits cannot discard existing obligations.
- Legacy JSON budget effects convert to currency at resolution boundaries; new commitments use explicit currency costs and TP, preserving authored outcomes during the staged economy refactor.
- Picture first: the painting of the town (CityMap, the home screen) or the room (PlaceScene) fills the screen above the bottom bar (`Scene`), and everything else is a sign on it (`SceneMark`: urgent, new, talk) until it is tapped. Do not add standing panels or paragraphs to these screens; a new activity gets a mark, an entry in “What now?” or a line in a dialog. Travel goes through the store’s move(), which queues a DP-costing decision so the time rules stay in one place. See docs/work-packages/U-05-picture-first.md.
- Place screens use painted 2D backgrounds with percentage hotspots; up to five people stand in the room and the head count (`PeopleHere`) lists everyone; the 3D EmbassyScene is no longer mounted. Capital mail goes to the secure fax (embassy only) by sender; other mail to the PC or the BlockBerry, which is opened from the bottom bar beside round status, the ministerial visit (`VisitPanel`) and End block.
- Whoever speaks uses `TalkSheet` (large face, one short line, answers) and `Answer` (cost as gems, with “· N DP” for screen readers, which the browser playthrough reads too). Aim for 40 words before a choice; workload and other bookkeeping go in a closed `<details>`.
- Every posting has two concurrent story arcs: a chapter-long mission and daily side stories or side quests. Preserve both when extending the game; see GAME_DESIGN.md for the design rule.
- The diplomatic setting is around 2006: call the group the EU, use real country names only for EU member states, and keep the host and other third countries fictional and non-obvious. Preserve the user's deliberately anachronistic "Team Europe" satire; see GAME_DESIGN.md and EU_DIPLOMATIC_CAST_PLAN.md.
- Phone mail uses Mailbox's single-pane mode with explicit inbox/back navigation; office mail and fax retain their two-pane layout so the phone reader gets the full available width.
- Who is where when lives in src/game/presence.ts (character `hours` in campaign.json, table in docs/PLACES.md); never list people by `location` alone when the block matters.
- What is waiting (which mail is on which device, what will be marked ignored at the end of the block, the first-day grace) lives in the pure src/game/inbox.ts, with the first-day checklist in src/game/first-hour.ts; badges, the arrival line and the end-of-block confirmation only render it, and the store's advance() uses the same predicates (`isFax`, `neverIgnored`, `inFirstDayGrace` in rules.ts).
- “What now?” suggestions are built in the pure src/game/next-actions.ts from the store’s own checks (`checkQueue`); the first is shown in one line over the picture, the rest on demand. A new kind of activity needs an entry there and a `useUi` target that opens it.
- The posting briefing is authored in JSON and stays readable in the BlockBerry inbox; it no longer pops up. The first day is explained by its `tips`, one sentence from a colleague at the moment it is useful (src/game/tips.ts).
- The career (identity, background indexes, results, legacy flags) lives in src/game/career.ts and persists in three save slots managed by src/game/saves.ts; `useGame` only holds the active posting, so add career-level data to `Career` and posting-level data to the game state, and keep export codes validated by the zod schemas in career.ts.
- Crises are authored in each chapter pack’s crises.json, all their rules (rescue price, favours, meter ceilings) live in the pure src/game/crisis.ts and are derived from `crisis:<id>:saved|lost:<stake>` story flags, so never store them separately and pass `ceilings(storyFlags)` wherever a meter can rise.
- “Send people to jobs” (N-01, N-02) is a second form of the game on trial, next to the first one: content in the chapter’s dispatch-*.json, pure rules in src/game/dispatch/rules.ts, its own saved state in src/game/dispatch/store.ts, screens in src/game/components/dispatch/. It shares nothing with useGame or the career saves; keep it that way until the owner has decided which form stays. Every result is a scene, and every job text says who wants what, by when, and what happens if nobody goes. A day also has faxes, places the player goes to in person (`trips`), and people who remember (`memories`; ask for `mood.<person>` in conditions, never store a mood). See docs/work-packages/N-01-send-people.md and N-02-fax-visits-memory.md.

## Work packages

- The plan lives in docs/MASTER_PLAN.md. Take one package at a time.
- Check that the package's dependencies are merged before starting.
- Put the package id in every commit message, e.g. "F-01: add CI workflow".
- Run `npx tsc --noEmit`, `npm run lint`, `npm test` and `npm run build` before pushing.
- Never rewrite pushed history.
- Tick the package in roadmap.md.
- Finish with a summary of decisions.

## Content checker

`npm run content:check` validates every chapter pack with zod schemas (closed objects, so typos like `requiresTriat` fail) and cross-references: character, location, venue, portrait, trait, stat, task, outlet and event ids; duplicate ids; flags read but never set (error) or set but never read (warning); missing result texts; scenes where every choice is gated; days outside the chapter; dangling or unreachable dialogue nodes; and text length limits (warnings, from docs/WRITING_GUIDE.md). It prints findings by file and JSON path plus per-chapter counts, and exits 1 on any error. The dispatch-*.json files of “send people to jobs” are checked in src/game/dispatch/check.ts: facts that are read but never set, entries that are never reached, missing people, and length limits. The logic is the pure `checkChapter` in src/game/content-check.ts; flags that store.ts sets itself live in `CODE_SET_FLAGS` there, so add to it if code starts setting a new flag. CI runs it after the tests. Run it after every content change.

## Simulated playthroughs

`npm run sim` (`bun scripts/sim.ts`) plays whole chapters with six bots (careful, socialiser, reckless, ignorer, press-reader, newcomer) across every trait build and several seeds, through the real `useGame` store and rules, and prints a balance report; `--seeds N`, `--chapter <id>`, `--json <file>` are the options. The code is in src/game/sim/: `player.ts` queues the same PendingDecision shapes the React screens build (change it when a screen's decision changes), `bots.ts` holds the habits, `run.ts` plays one run and returns a `RunResult`, `report.ts` aggregates. No React, no DOM, no Math.random: runs are seeded and reproducible (sim seed 1 uses the store's shipped game seed). sim.test.ts runs a reduced matrix against thresholds set from what the game achieved when F-05 was written, each with the master plan target and whether it is met; when you improve balance, tighten the thresholds, and when a change fails one, decide whether it is a regression or a deliberate change. Findings are in docs/BALANCE_REPORT.md; regenerate its tables after content or rule changes.
