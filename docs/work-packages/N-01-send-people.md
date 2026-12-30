# N-01 Send people to jobs: Days 1 to 3

> The separate form described here is gone. Its content and rules live on inside the full game: [N-03](N-03-jobs-in-the-full-game.md).

Jonas, 24 December 2026: some very short texts are hard to understand, humor comes last, and "think hardest on user experience and the game and if the form we have is the best for this type of game". Six forms were compared and one was built as a sample. On the same day Jonas chose **Build Days 1 to 3** of the form "send people to jobs".

The live game stays as it is. The new form stands next to it, behind its own entry on the title screen, until Jonas has played it. Nothing of the old form is removed in this package.

## The day

1. **Morning.** The town, with one sign per job. There are always more jobs than people.
2. **Send.** A job says who wants what, by when, and what happens if nobody goes. Each colleague has a fit (good match, might work, risky) and one sentence why.
3. **The jobs play.** Every job is a short scene straight away, also the ones nobody went to.
4. **The phone rings.** One decision a day.
5. **Evening.** Three people want to talk, there is time for one. What they want changes the next day.

One new thing a day: Day 1 is four jobs and three people; on Day 2 the player can go in person, and then Maxim the intern answers the phone; on Day 3 Pavel is back and there are six jobs. On the evening of Day 3 the Minister's adviser lands and tests everything that was arranged or left: plane, road, light, dinner, bed, newspaper.

> Changed by [N-02](N-02-fax-visits-memory.md): the morning also has faxes, the player goes to places in person after sending the team (one on Day 1, two on Day 2 and 3), and people in the city remember. The balance table below is from before that.

## Rules

- A person does one job a day. Only two numbers exist, Capital and Ombrazia, from 0 to 10. At 0 the posting ends.
- Nothing is random. The same choice always has the same result, so a player can learn from it. A game that starts again shows the side jobs first that the player has seen least.
- What was left or half done comes back as a new job, a headline or a scene. At most two such jobs come back on Day 2 and three on Day 3; then come the jobs of the day, then side jobs until the list is full (4, 5 and 6 jobs).
- **The adviser’s list** is always one tap away: six lines, each arranged (✓), not quite right (~), gone wrong (✗) or still open. It is the only goal a player has to remember. Her verdict on the evening of Day 3 counts the lines that are arranged: 6 “Ready”, 4 “Almost ready”, 2 “Not quite ready”, fewer “Not ready”.
- A scene tells first and counts afterwards: the numbers and the list only move once the result has been read, and small signs say which of them moved.
- **Every scene shows the thing it is about**, between the people: the goat, the plane, the flag. When a result changes the thing, the picture changes, too: the goat gets a badge, the flag an arrow. The person in the picture is the one who is met there, and at night or without power the picture is dark.
- One page of the visit tells about one place. What does not fit on a phone becomes a page of its own.
- **Text:** every job names who wants what, by when, and what happens if nobody goes. Every button says what the player will do. A joke may come on top of a fact, never in its place. No sentence needs a previous scene to be understood.
- Results are at most two short paragraphs. A job text has at most 45 words.

## Where things are

| What                                   | Where                                                          |
| -------------------------------------- | -------------------------------------------------------------- |
| Jobs with all their results            | `chapters/<id>/dispatch-jobs.json`                             |
| Days, calls, evenings, newspapers      | `chapters/<id>/dispatch-days.json`                             |
| People, places, the visit, the verdict | `chapters/<id>/dispatch-cast.json`, `dispatch-visit.json`      |
| Rules (pure)                           | `src/game/dispatch/rules.ts`                                   |
| Saved state                            | `src/game/dispatch/store.ts`, key `persona-non-grata-dispatch` |
| Checks for the content                 | `src/game/dispatch/check.ts`, run by `npm run content:check`   |
| Screens                                | `src/game/components/dispatch/`, styles in `dispatch.css`      |
| Things in the pictures                 | `src/assets/things/*.png`, named in `THINGS` in `types.ts`     |
| Entry on the title screen              | `DaysPanel.tsx`, opened by `src/routes/index.tsx`              |

A result may `set` facts (they stay), set facts for `tomorrow` (they hold for one day) and change Capital (`c`) and Ombrazia (`o`). Everything that depends on earlier choices reads facts through `when`; an empty string means "not set". In a list of variants the first one that holds is used.

A job, a result, a call, a talk and a line of the visit may name `things` and say that it is `dark`; what a result says replaces what its job says. A result may also name another `host` than its job, or nobody (an empty string). The pictures of the things are 64 pixels high and stand on their lower edge.

The careers and saves of the old form are not touched: the new form has its own saved game and never reads or writes theirs.

## Balance

1,500 simulated games for each way of playing, with random answers in conversations and on the phone:

| How the player sends people        | Has to leave early | “Ready” | “Almost ready” |
| ---------------------------------- | -----------------: | ------: | -------------: |
| Without looking                    |                20% |    0.2% |            30% |
| Always the best fit                |               0.4% |     13% |            71% |
| Down the list, best free colleague |               0.3% |      0% |            89% |
| Always the worst fit               |                67% |    0.1% |            11% |
| Only two people a day              |                92% |      0% |             1% |

So sending somebody is nearly always better than sending nobody, the fit matters, and “Ready” needs good answers as well. `src/game/dispatch/playthrough.test.ts` keeps these limits and also checks that every written scene can be reached.

## Steps

- [x] Rules and saving, test first
- [x] Content for Days 1 to 3 and its checker
- [x] Screens for phone and computer
- [x] Balance: play all jobs with every person, and random players
- [ ] Jonas plays it. Nothing further is built before that.

After that, if he wants to go on: Days 4 to 15, then the old planning windows go, then the humor pass.
