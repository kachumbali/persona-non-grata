# N-02 The fax, your own visits, and people who remember

> The separate form described here is gone. Its content and rules live on inside the full game: [N-03](N-03-jobs-in-the-full-game.md).

Jonas, 24 December 2026, after the first look at N-01: sending people to jobs is “a good addition”, but the old elements should stay: answering the faxes and the crypto fax, choosing something to do yourself, going to the places in the city, and “meaningful interactions with the people that they remember”.

N-01 replaced these with jobs. This package brings them back **into** the new days, so that a day is again the day of somebody who runs an embassy. The live game stays as it is, and nothing is merged before Jonas has played.

## The day

1. **Newspaper** (Day 2 and 3), as before.
2. **The fax machine.** Two papers every morning: an open one and a crypto fax, which arrives in code and has to be decoded first. Each wants an answer.
3. **Your team.** Send people to jobs, as before, but only colleagues.
4. **And you?** The same map, now with the faces of the people in the city. The player goes to one place on Day 1 and to two places on Day 2 and 3: to a person, or to a job that nobody does. Who keeps one place free on Day 2 or 3 answers the phone in person; otherwise Maxim does.
5. **The day.** The results of the team and the player’s own visits take turns, so that nobody only watches.
6. **Evening**, as before. On Day 3 the adviser comes.

There are exactly as many jobs as the team and the player can do together. So **every visit costs a job**.

## The people

Six people in the city, always in their own place. Each can help with one line of the adviser’s list, each has a small problem that says who they are, and each speaks to the adviser at the dinner on Day 3.

| Person         | Place            | Can help with | The first visit                                                 |
| -------------- | ---------------- | ------------- | --------------------------------------------------------------- |
| Director Ndao  | Foreign Ministry | The plane     | Everybody wants a signature from him. What do you want?         |
| Bako           | Golf club        | The road      | You see him push his golf ball with his foot. Did you see it?   |
| Ruth Vale      | Press club       | The newspaper | Her parrot repeats everything. What do you tell it?             |
| Marcel Deux    | His bar          | Her bed       | He can get everything, except a title. He wants to be a consul. |
| Celeste Norren | EU Delegation    | The dinner    | One last biscuit, and nobody may take it. What do you think?    |
| Dr Chen        | UN House         | The light     | Four hundred pages of report. Have you read them?               |

- **The first visit** is a choice between making a friend (nothing now), taking something now (it helps at once, and it is remembered), and something in between.
- **Somebody who likes the player** offers help on the next visit: they arrange their line of the list, or something else.
- **Somebody who is annoyed** has to be won back first.
- **A person sees one of us a day.** If a colleague has a job at their place, the player cannot visit them. If the job there is open, going there means doing it.
- **They remember.** An answer, and sometimes what a colleague did there, leaves a memory: one sentence the player can read (“You saw him cheat at golf, and you said nothing”), and whether the person likes the player more or less for it. The screen says so at once: “Bako will remember this.”
- **It comes back** on the next visit, in the fax of the next morning, in the newspaper, in the work of the team there, and at the dinner: the adviser asks the guests about the new head of the embassy, and up to three of them tell her what they remember. Whoever has met nobody hears: “Who?”
- The end shows what the city remembers.

## Rules

- Nothing is random. No new number on the screen: how a person feels is a word (likes you, annoyed with you), and conditions ask for it as `mood.<person>`: `good`, `bad` or an empty string.
- A fax is content of its day (`faxes`), one entry per slot, each a list of variants. A fax without answers is only read. A fax can put a job on the list of the day, so the list is made after the last fax.
- A person in the city is a contact (`dispatch-contacts.json`) with a list of meetings. A visit plays the first meeting that holds and has not happened yet; without one the person has no time.
- An answer can go on with another question (`more`) instead of a result.
- A memory (`memory` in any result) names the person, what they remember, `likes` (+ or −), and what they tell the adviser (`tells`).
- One question per screen, no new windows. The team and the player’s own way are two steps on the same map.

## Texts

The rules of N-01 hold: who wants what, one fact per short sentence, no leaning on earlier scenes. In addition: a fax has at most 45 words, a memory 14, what a guest tells the adviser 32.

## Watch out for

- A person whose only job was given to a colleague after the player had chosen to visit them: the visit goes away.
- Meetings that nobody can reach because the mood or the order of the list hides them.
- A fax that asks about something the player has not seen yet.
- A saved game of N-01: it has no faxes and no visits, so a new game starts.
- The length: a game should stay near 20 minutes.

## Balance

600 simulated games for each way of playing, with random answers. The two numbers start at 4 instead of 5, because the player now does more in a day.

| How the player sends the team | Where the player goes | Has to leave early | “Ready” | “Almost ready” |
| ----------------------------- | --------------------- | -----------------: | ------: | -------------: |
| Without looking               | Anywhere              |                15% |      1% |            34% |
| Without looking               | To people only        |                21% |      1% |            29% |
| Without looking               | To jobs nobody does   |                 5% |      0% |            40% |
| Without looking               | Nowhere               |                36% |      0% |            17% |
| Always the best fit           | Anywhere              |                 1% |      8% |            77% |
| One person a day              | Nowhere               |               100% |      0% |             0% |

So going somewhere is always better than staying, a job is the safe choice and a visit the one with a story. A game has about 60 screens and 1,600 words of story, plus the job texts.

## Steps

- [x] Rules, test first: fax, own ways, meetings with several turns, memory, dinner
- [x] Checker and saving
- [x] Content: 6 or 7 faxes a game, six people, what they remember, new jobs in person on Day 1
- [x] Screens for phone and computer
- [x] Balance and playthroughs
- [ ] Jonas plays it. Nothing further is built before that.
