# N-03 Team jobs inside the full game

Jonas, 25 December 2026, after playing Day 1 of the separate form (N-01, N-02): every step is a multiple choice, and there is no freedom to move, explore, read the press or write cables. He wants the full game back, with the jobs in it: the character builder, a crazy flight as the opening, clearer jobs in a morning meeting and later on the computer, the BlockBerry, a secretary who helps on every screen, calls and texts, free travel, and Diplo-Points as the budget.

So the separate form is gone. Its jobs, scenes, faxes, evening talks and memories are now part of the embassy game. A save of the separate form is left alone and no longer read.

## A new posting

1. **Character builder**, as before.
2. **The flight** (`prologue.json`, `Prologue.tsx`). Capital calls at five in the morning: the Ambassador is gone, and the player takes over. The post plane is full of goats. Two decisions on the way give a small head start (money, trust or a meter). It can be skipped.
3. **The secretary** (`secretary.json`, `Secretary.tsx`), a man or a woman by chance, meets the player and stays for the whole posting. Whoever has the same portrait as the player gets another one.
4. **The office**, with the team waiting.

## The day

- **Morning meeting.** The secretary says what matters today. Then one job after the other: what it is, by when, what happens if nobody goes, and who fits. A job can be decided later. The meeting costs nothing and is open until the afternoon ends.
- **Later in the day** the same jobs are on the computer (“Team jobs”), on the map, as notes in the rooms, and in the secretary’s calls. Until the part of the day ends, every order can be changed.
- **Jobs run out** at the end of the morning, midday or the afternoon (`until` in `dispatch-jobs.json`). Results come back as scenes when the part of the day ends. Somebody on a job outside is not in the room.
- **The player** goes anywhere, does a job in person (2 DP, plus 1 for a place that is only a stop on the way), sits down with somebody who remembers (1 DP), answers a fax (1 DP), talks to a colleague in the evening (1 DP). Reading and looking cost nothing.
- **Cable to Capital** (`cables.json`, 1 DP, once a day from the afternoon): as it was, or a little better than it was. A better one earns more, and Capital sometimes finds out.
- **Day 3, evening:** the Minister’s adviser. From Day 4 on there are only the jobs that have nothing to do with her.

## Numbers

One step of a job is worth 3 points of HQ or Host. A fax without an answer costs 2 points of HQ. A made-up cable that is found out costs 7.

Measured with the players of `npm run sim` (12 games each, helper in the project folder): careful play still ends in a promotion, with the same meters as before. On the morning of Day 4 HQ stands at 85 when everybody is sent where they fit, at 73 when people are sent by chance, and at 19 when nobody is ever sent. Who never sends anybody is recalled in about half of the games.

## Where things are

| What                             | Where                                                            |
| -------------------------------- | ---------------------------------------------------------------- |
| The team in the full game (pure) | `src/game/team.ts`, on top of `src/game/dispatch/rules.ts`       |
| Cables, secretary (pure)         | `src/game/cables.ts`, `secretary.ts`, `secretary-words.ts`       |
| Actions                          | `teamActions` in `src/game/store.ts`                             |
| Screens                          | `src/game/components/team/`, `Prologue.tsx`, `FlightPicture.tsx` |
| Checks for the content           | `src/game/content-check.ts`, `src/game/dispatch/check.ts`        |

The team exists only after `arrive()`. A posting saved before this package goes on without it. The simulator calls `start()` and plays without the team.

## After Jonas played on December 30

- Answers seemed dead: they cost a point the player no longer had, and the refusal was one grey line at the bottom. Now every answer the store would refuse is disabled with the reason under it (`foresee` in the store), refusals elsewhere use the `Refusal` box, and a finished exchange shows its result again instead of dead buttons.
- Talking is free: conversations, calls, story leads, sitting down and evening talks cost the player nothing. Work that follows from an answer takes a point of the colleague who does it (`busyAfter`, `helper` on the decision). 34 simulated careers per habit before and after: careful play promoted 28 and 29 times, newcomers 26 and 26.
- “Who has time?” leads to a talk with whoever is tapped.
- **Inviting people** (`invites.ts`, `invites.json`): the contacts on the BlockBerry instead of a list on the computer. The player calls (an answer at once, if somebody picks up) or texts (always read, answered when the next part of the day begins), for today or tomorrow. People can suggest another time. Places say who may come (`guests`, `notFor`, `open` on the venues in `campaign.json`): the kitchen is for the team only, the Gilded Palm for guests only. Nothing happens by itself then: the player goes there (a sign on the town map, `Meal.tsx`; 2 DP, or 1 where they already are) and chooses what to say at the table. Who does not come loses 6 trust, who calls off late 3.
- **Visit plan** (`visit-plan.ts`, `VisitPlan.tsx`) replaces “Staff & diary”: tasks as tiles, people as faces with their points and the reason why not (`FaceChoice.tsx`), no lists to scroll.
- **Calendar** (`planner.ts`, `DayPlanner.tsx`), the same on the computer and the phone: parts of the day as hours, one colour for each kind of thing, a column for the team, and all 15 days at once. Invitations are answered in it; breaks, meals alone and lessons are added in it.
- In an effect, never return what `scrollIntoView` gives back: newer browsers answer with a promise, and React stops.

## After Jonas played on December 25

- **Conversations wait for the story.** Topics can carry a `when` (see docs/WRITING_GUIDE.md); `pickTopic` in `src/game/dialogues.ts` and the content check know it. All 50 topics were read for things a newcomer cannot know. Mira Sene now introduces herself first; her map with the photo places and her crews wait for the port project or for Day 4, when Capital writes about the port. The biscuit topics wait for the meeting about the biscuits, and three office conversations no longer repeat an evening talk.
- **One tick box** (`TickBox.tsx`) for the whole game: 32 pixels, and the whole line can be pressed.
- **The points of the colleagues** (`src/game/staff.ts`, `StaffPoints.tsx`): under everybody in the embassy, in the conversation, and for the whole team behind the button beside the player’s own points.
- The simulated players win as often as before. Three limits in the simulation tests now look at the average instead of the unluckiest seed.

## Watch out for

- While a scene is open, the bar, the calls and the press wait. The ending waits until the last scene has been told.
- The secretary says one thing at a time: a call, then the meeting, then a text, then an explanation.
- The jobs name places the map does not have (harbour, airport, hotel). They get a sign of their own and cannot be visited, only driven to for a job.
- Days 4 to 15 have few team jobs. More follow after Jonas has played.
