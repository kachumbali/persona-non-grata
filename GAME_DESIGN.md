# Game design

## Two concurrent story arcs

Every posting carries two kinds of story at the same time:

- **Chapter mission:** A longer arc that gives the posting its main objective and runs through the chapter. In Chapter 1, the mission is preparing for the Minister's visit.
- **Daily side stories:** Smaller, day-to-day situations and side quests that give the player decisions to make alongside the mission. These can involve embassy staff, contacts, invitations, messages and events. They may develop over multiple encounters and their consequences can affect relationships, resources or the chapter mission.

Both arcs should remain present as the game grows. Daily stories should offer room for humour and meaningful choices without replacing the chapter mission; mission pressure should give those choices context without crowding out the daily stories. Decisions should produce consequences wherever practical, including later payoffs when appropriate.

## On trial: send people to jobs

A second form of the game stands next to the first one, for Days 1 to 3 only, behind its own entry on the title screen (N-01). The player runs the embassy for the absent Ambassador. Each morning the fax machine wants answers, one of them to a paper in code. Then the town shows more jobs than there are people; the player decides who goes where and what stays undone, and then goes into town in person: to a job that nobody does, or to one of six people (N-02). They remember what was said, help those they like, and tell the adviser about it. After that every job then plays as a short scene, the phone rings once, and in the evening there is time for one conversation. What was left or half done comes back as a job, a headline or a scene. On the evening of Day 3 the Minister’s adviser lands and tests six things: plane, road, light, dinner, bed and newspaper.

There are only two numbers, Capital and Ombrazia, no planning windows, no money and no randomness: the same choice always has the same result. The fit of a colleague is shown before the choice, the result only in the scene. The rest of this document describes the first form, which stays as it is until the owner has played the new days and decided. Rules, content and balance: docs/work-packages/N-01-send-people.md and N-02-fax-visits-memory.md.

## Mission steps, setbacks and the arrival

Each mission task is an ordered chain of steps authored in `chapter.json`. Six Port Hesperia steps have a gatekeeper and routes chosen in the diary. Other steps can still be delegated, done in person, or confirmed by mail. Mail for a gated step can be answered, but the player must choose a route to complete the step. The official route needs no favours, facts, money or trust; it costs 3 DP and a delivery delay. Shortcuts may cost money, goodwill, favours or future obligations. A delivery is completed on its due morning; the step remains open until then.

Setbacks reopen completed steps and cancel deliveries that have not arrived. A non-official route invalidated this way is spent; the official route remains available. The content checker calculates recovery with official delivery times. Favours owed to the player are earned through choices; favours the player owes are called in two days later. Reading selected clippings or making choices teaches facts. Mira's request for a clean-port statement reduces Bako's trust and closes his favour route; reading the reshuffle story closes it too.

Money for the steps is ring-fenced like the visit reserves. The mission reserve holds the largest reserve-funded route cost per unfinished step, plus possible setback costs; optional spending cannot touch it. Money routes cost 1 DP, ƒ200–300 and 2 host goodwill. They produce adequate quality; other routes produce good quality. On arrival each completed adequate task costs 2 HQ goodwill, without changing ending thresholds. The final cable uses the chapter's task-quality text.

The last day is played. The Minister arrives on Day 15: its four blocks are played, the arrangements are closed, and the ending is decided when the last block resolves. A meter at zero still ends the posting at once.

## Capital's démarche board

Capital sends time-bound instructions to the secure fax and the embassy desk's démarche board. The board shares the ordinary block plan and its capacity ledger with mission work. Personal delivery costs 2 DP and travel; gravitas, the recipient's trust and a relevant fact affect the outcome. Staff delivery uses delegation and can produce a protocol incident if the messenger is too junior. A note verbale uses staff time and is adequate at best. A joint EU delivery needs coordination at the EU Delegation; poor trust may delay its delivery by a block. The player sees the outcome in the situation report and a report on the secure fax. The mission never requires a démarche, though a good delivery can earn a favour.

The contradictory umbrella instructions demonstrate supersession: the earlier fax remains visible and can be delivered, but doing so after the correction fails. The compulsive démarche trait adds one seeded, unrequested note per trip to the ministry, drawn from four authored outcomes. Failed or missed instructions can affect goodwill; leaks appear in later press. Posting saves retain board progress and old saves silently skip instructions whose deadlines have already passed.

## Relationships and gossip

Each person has two or three authored NPC traits and a chapter-specific want. A first meeting applies affinities to the player's trust; later positive gains can be modified by compatible or incompatible player traits. Pair cooperation remains numeric for delegation, with named states derived from shared thresholds. Working together can strengthen a click or worsen a clash. Authored tags include a former couple, mentorship and a shared office. A state transition appears in the situation report. The Who is who notebook shows only met people, revealed traits and known ties, alongside favours. Career results retain each person's final state, value and tags.

Gossip is stored as known facts, with authored sources, subjects, knowers, sensitivity and reliability. Conversation, receptions, press and overhearing can reveal it. The player can keep it, pass it to a listener or deny it to its subject; false or half-true items cost Capital goodwill when passed. A subject can hear about a disclosure later. The supplier rumour opens an additional clean-port démarche approach. Relationship-gated episodes can change ties between other people, including a two-step repair; ignoring a dispute can worsen it. These side stories never gate the visit mission.

## Remembered conversation choices

Selected dialogue choices set a story flag when the block resolves. An authored location lead with `requiresFlag` and `daysAfterFlag` continues that choice on a later day; `storyFlagDays` records the resolution day in the posting save, while old saves keep already-earned leads available. The Who is who notebook names the person, the remembered choice, the place and the first available day. These follow-ups can teach mission facts, grant favours, change relationships or create complications, but remain optional and never remove the mission's official route.

## Character-specific hospitality

Hospitality remains the same scheduled decision with the same DP, colleague capacity, venue preference, fatigue and cash rules. For an authored guest, the diary presents a short scene before the invitation is queued; choosing a reply schedules the outing and shows its result immediately and again in the round report. The reply adds no DP and no extra trust. Ketu, Pavel and Ruth each have a first outing and one second outing whose framing remembers the first reply; earlier office conversations can also change the first scene. Once the follow-up resolves, later outings use the generic social result rather than repeating a completed scene. Content lives in the chapter's `hospitality.json`, and old saves without a first-reply flag use the follow-up's default framing.

## Evolving personnel file and debrief

Resolved choices can increment authored counters. Reputations are earned at thresholds, affect greetings, unlock optional choices and can appear in the next press review; the oldest active reputation is replaced when a fourth is earned. A posting also produces at most three earned quirks, triggered by counters, sustained reputations or flags. A quirk can change stats or cure a starting trait. Selected high-stakes decisions can drift one stat by one point. Counters belong to the posting; earned quirks, cures, stat drift and active reputations are saved with the career and apply immediately and in later postings. Personnel Directorate amendments are available on the secure fax.

The final cable leads a scrollable debrief. It compares the starting and final personnel file, chooses a deterministic epithet from recorded choices, and draws three promotion-board voices from people who know the player. Mission quality, démarches, relationships, debts, misinformation and consequences remain visible. The chapter defines the payslip amounts; its total is added to career savings once when the ending is recorded. The complete debrief can be copied as plain text.

## Diplomatic calendar

Daily side stories can arise from the wider diplomatic community: other countries' national-day receptions, EU coordination meetings, UN and other multilateral meetings, and invitations from diplomats at other missions. These are opportunities for relationships, information and diplomacy as well as competing demands on the player's time. Depending on the event, the player may attend, send a colleague or decline, with consequences appropriate to the host and circumstances. Some encounters can lead to follow-up stories or affect the chapter mission.

## Agenda and waiting mail

The player can always ask what they are doing, where, with whom and what is coming. Every commitment line reads what, choice, where, who (by name), DP and cash, and never the outcome. The diary shows today block by block (past, now, later), then a "Coming up" list for three days, including the language exam when the player is, or can still become, eligible. Mail has a home: Capital's goes to the secure fax in the embassy, the rest to the PC in the office or the BlockBerry elsewhere. Anything that will be marked ignored at the end of the block gets a strong badge on its device, mail that is only unread a quiet one, and a “What now?” line over the picture names the next thing to do, with up to two more behind an arrow, each a button that goes straight there (the pop-up, the fax, the PC, Staff & diary with the task chosen, Démarches, the phone diary or the travel confirmation). Its order and its limits (only what can be done now, never contradicting the end-of-block confirmation) live in `src/game/next-actions.ts`. Ending a block with such mail or an unanswered appointment asks for confirmation first. The first morning is gentler (Capital's Day 1 Morning mail is held until Midday, the first ignored mail of a career costs half), a colleague explains one thing at a time in a single sentence instead of a briefing pop-up, and a five-line checklist behind the same arrow points a newcomer at the fax, the PC, a mission step, a colleague and the End block button; finished or dismissed, it never returns in that career. The “Visit” button in the bottom bar shows steps done and pace, and after a block ends the BlockBerry shows what happened (goodwill changes with their causes) before the player’s own numbers. Display never changes a rule: the rules live in `src/game/inbox.ts` and `src/game/first-hour.ts`, and components only render them.

## Period and diplomatic satire

The setting is around 2006, with EU membership based on the 25-member period after the 2004 enlargement; the exact fictional roster and Bellaluxe membership slot are still design decisions. The BlockBerry, fax machines, desktop computers and other period technology belong in the setting. In player-facing text, call the group the **EU**, without a membership number. EU member states may use real country names; the host country and all other third countries use fictional, non-obvious equivalents. Bellaluxe's 17.6% contribution is an in-universe comic premise, not a claim about a real member state's historical contribution.

The EU setting combines the mid-2000s atmosphere with the user's requested EU Delegation and "Team Europe" language as intentional anachronisms. The head of delegation champions joint initiatives, while member states negotiate workload, ownership and credit; host officials can favour larger partners and overlook smaller missions. National-day events, speaking on behalf of absent states, and the absurd extension of budget shares into biscuits, speaking time and credit are material for recurring, consequential stories. See EU_DIPLOMATIC_CAST_PLAN.md for the proposed cast and implementation plan; its unresolved setting choices are subject to review.

## Embassy staff and cooperation

The player has separate trust with each colleague and cooperation between pairs of colleagues. Dialogue that changes cooperation identifies the other colleague explicitly; older queued named conversations retain their intended pair when resolved. Generic conversations do not silently change an unnamed pair. A joint visit assignment uses two staff DP per colleague: either person can supply the required expertise, but both must have trust of at least 25, fatigue below 80 and mutual cooperation of at least 25. Both accrue work fatigue; routine-duty displacement is still explicit and affects the existing capacity ledger.

Embassy staff stories are optional daily arcs alongside the Minister's visit. Sola and Elise's disagreement about consulting local partners branches into different follow-ups according to the player's choice. The existing Pavel–Anselm rivalry also leads to a different later embassy scene for mediation or an order to cooperate. These scenes record trust, pair cooperation and other authored effects at the end of the block, and do not make the chapter mission depend on completing them.

## Character statistics and traits

Charm adjusts positive social and contact trust gains (minimum +1); Gravitas adds up to +2 HQ goodwill to formal decisions. Plausible Deniability changes negative ignored-instruction and missed-event effects by 10% per point away from 3, rounded toward zero. Stamina affects DP and overnight energy; Liver affects alcohol tolerance and adds social trust when drinking. A Functional Alcoholism character who drinks in the evening has −1 DP the next morning. Reply-All Reflex can misdirect one reply in four; the queued message may be recalled for one extra DP before the block resolves. Name-dropper improves positive interactions with host officials and loses Ruth's trust when a tagged name-dropping choice is used. Traits and stat requirements can unlock visibly tagged options; the builder requires a flaw and at most four traits. Existing saves retain their characters and receive no retroactive hangover.

## Morning press review

Each morning's optional review combines a developing fuel-quay story with consequences of earlier decisions and local filler. Reading the signals from Day 4 can reveal an optional ministry lead; early action protects the generator fuel reserve, while late procurement costs more without blocking the visit. The review can be skipped and reopened during the morning. One clipping per day can be sent to Capital; Lucien can identify the significant item for one DP. Maxim substitutes when Lucien is tired, recently worked late or is unavailable by chance. At Ombrazian levels 0–1 the copy uses Maxim’s translation; from level 2 it uses the standard text, and level 3 reveals the original’s extra nuance.

## Languages and personal study

The career records language levels and progress. Bellaluxian starts at 3; new diplomats distribute four points between two other working languages. Each chapter defines its host language. Lessons and field practice build progress towards levels 1–3; the examination certifies level 4. The tutor is paid from a personal advance, separate from embassy funds. Tutor fees are deducted once from the final salary; the advance is a payment on account and is displayed for information, not added a second time. The tutor sends homework and withdraws after three unanswered exercises. Sola uses staff capacity, and the fixer can teach during a journey. Interpreters also spend staff capacity. The language choices preserve ungated routes through the mission.

## Chapter packs

A chapter is data. Everything specific to one posting lives in `src/game/chapters/<id>/`: `chapter.json` (id, label, title, year, era, number of days, time blocks, mission tasks with their steps and setbacks, ending texts and ordered ending rules, starting meters, energy, relationships, funds, visit reserves and supplement) next to the content files (campaign, dialogues, emails, invitations, press, posting briefing, conversation payoffs, staff duties, embassy, EU representation, mail choices). `src/game/chapters/index.ts` registers the packs and exposes `activeChapter()`; the rules, the store and the components read the active chapter at call time, so a second chapter needs new data, not new rules. Ending rules are checked in order and the first match wins; a rule marked `finalDay` is only checked on the last day. Career-level data (traits, backgrounds, portraits) stays in `src/game/data`. Saves record a `chapterId`.

## Career and save slots

A diplomatic career outlives one chapter. `src/game/career.ts` holds the pure `Career` record: identity, the three background choices as indexes into `data/backgrounds.json` (null for migrated saves), traits, earned quirks, languages, rank, savings, property, reputations, people (trust and an optional note), legacy flags and one `ChapterResult` per finished posting (ending, day, final meters, score, legacy flags, story outcomes, final trust per character, finish time). Legacy flags are a copy of the posting's story flags without bookkeeping prefixes (`social:`, `dialogue:`, `reward:`); later chapters may react to them.

The browser keeps three save slots under `persona-non-grata-slots`: `{ version, activeSlot, slots: [Slot | null × 3] }`, where a slot is the career plus the posting in progress (or none, between postings). `useGame` remains the store for the posting being played; `src/game/saves.ts` loads a slot into it (activating the posting's chapter), writes the posting and career back on every change, and records the chapter result once when a posting reaches its ending. The old single save (`persona-non-grata-save`) is migrated into slot 1 on first load and left in place as a backup.

A slot can be exported as a code, `PNG1.` followed by base64url of the JSON and a checksum, and imported into an empty slot, because browser storage can be wiped. The code includes the posting in progress. Imported data is validated with zod and truncated or altered codes are rejected.
