# Writing guide

House style for every scene, mail, conversation and newspaper item in Persona Non Grata. The audience knows diplomatic life. They laugh at recognition, not at explanation.

## Tone

Dry, institutional, deadpan. The narrator never winks. The humour comes from officials taking small things with total seriousness and large things with a shrug. Cliché is welcome when it is used exactly right ("taking note", "a useful exchange of views").

Jokes aim at institutions and habits: procedure, hierarchy, versioning, lunches, communiqués, budgets. Never at nationality, ethnicity, religion, accent or the way anyone speaks a language.

Do and don't, in the game's voice:

1. **Understate.**
   Do: "The minister is described as 'engaged'. He has left the building."
   Don't: "The minister storms out in a rage!"
2. **Let the process be the joke.**
   Do: "A corrected seating plan is issued, showing the lunch as it occurred and recording it as intended."
   Don't: "Everyone sat in the wrong places and it was hilarious."
3. **Use official language for unofficial events.**
   Do: "The incident is recorded as 'a full and frank exchange of biscuits'."
   Don't: "A fight broke out over biscuits."
4. **Keep numbers precise and slightly wrong.**
   Do: "Version 7.3 of the annex lists forty-one guests for a table of twelve."
   Don't: "There were way too many guests."
5. **Aim at the habit, not the person's origin.**
   Do: "The delegation answers every question with a question about the agenda."
   Don't: "Typical of people from that country, they never answer."
6. **Show the consequence in the result text.**
   Do: "Pavel files the incident report with deep satisfaction. The stapler remains missing."
   Don't: "That went well."
7. **Let the colleague have the last line.**
   Do: "'Ministers come and go,' says Pavel. 'The stapler was permanent.'"
   Don't: "Pavel disagrees with you."
8. **Keep the stakes small.**
   Do: "The summit's future depends on who speaks before the coffee."
   Don't: "War breaks out because of the seating chart."

## Hyperbole rules

Exaggerate the machinery, not the harm.

- **Scale up the bureaucracy; keep the stakes small.** A coffee order needs three signatures and a legal opinion. Nobody is hurt, nothing falls.
- **Follow the rule to its absurd conclusion.** If the rule says every delegation speaks for equal time, someone brings a stopwatch. If the budget share is 17.6%, someone claims 17.6% of the biscuits.
- **Understate in official language.** The more absurd the event, the flatter the sentence. "The chair noted that the situation had developed."
- **One absurd element per scene.** Everything else is plausible. The reader should believe the room.
- **Escalate by procedure, not by violence.** A problem produces a form, a form produces a committee, a committee produces a new problem.
- **Let the setting's numbers recur.** 17.6%, version numbers, annexes. Repetition is a running gag, not padding.

## Anonymising checklist

Run every anecdote through all of these. Do at least four. The more the better.

- [ ] Change the country (Bellaluxe, Ombrazia, other fictional countries; real names only for EU member states).
- [ ] Change the decade, or move it to the game's era.
- [ ] Change the rank of everyone (the ambassador becomes a head of section, the junior becomes a first secretary).
- [ ] Merge two people into one, or split one into two.
- [ ] Move the venue (a lunch becomes a reception, a capital becomes a port city).
- [ ] Change the object at the centre (a clock becomes a stopwatch, a flag becomes a cake).
- [ ] Drop anything ongoing, anything classified, and anything involving an identifiable private individual.
- [ ] Remove any phrase, nickname or catchphrase that belongs to one real person.

Two tests, both must pass:

1. **The source may recognise it.** The person who told the story should see their anecdote in the scene.
2. **A third party must not be able to identify the source or the people.** Someone who was in the room, or heard it second hand, should not be able to say who or where it came from.

If the second test is doubtful, change more. If it still reads as a specific real event, reject the anecdote.

## Structure rules for a scene

- **Every choice needs a visible result text.** The player always sees what happened.
- **At least one choice is available to every character build.** An ungated choice must exist. Gated choices are extras, never the only way forward.
- **Record consequences with flags.** Set a `flag` on choices that matter (kebab-case, for example `seating-moved`). Later events (`requiresFlag`, `requiresChoice`) and press clippings (`trigger.flag`, `trigger.outcome`) read them.
- **Optional stories never block the chapter's main mission.** A side story may cost goodwill, trust or time. It must never be required to finish the mission.
- **Trait-tagged choices** use `requiresTrait` (ids from `src/game/data/traits.json`). Give them an upside. Where it fits, add a backfire as well (a stat cost such as `sanity: -1`, or a result that quietly turns against you).
- **Three or four choices.** One safe, one bold, one cynical or procedural, optionally one trait choice.
- **No block without a decision.** Every scene asks the player to decide something.
- **Failure is funny.** The worst choice should be the most entertaining result, not a flat punishment.

## Conversations carry consequences

Every final reply without a trait or reputation gate leaves something behind, or `npm run content:check` fails. In `dialogues.json` a choice may carry:

- `groundwork`: `{ "task": "clearance", "step": "landing-form" }`. The step costs the player 1 DP less in person (never below 1). Spent when the step is done.
- `favour`: `{ "character": "golf", "delta": 1 }`. Only for people whose favour a mission route uses.
- `dp: 1`: somebody at the embassy has work to do because of this answer. Talking itself is always free for the player; the work takes one point of the colleague spoken to, or of the colleague named in `by`. Only set it when the result shows that person working (“Brush the cat first” does, “No comment” does not). Nobody outside the embassy can have it.
- `teaches`: a fact id that opens a route (`bako-objection`, `port-control`, `collection-point`).
- `flag`: read by an entry in `aftermaths.json`, a follow-up event or a payoff.

`aftermaths.json` entries are `{ flag, days, source, text, effects?, trust?, favour?, teaches?, groundwork? }`. They arrive once, at the start of a day, at least `days` (1 to 3) after the choice. The text recalls what the player said, in one or two sentences, and places nobody where they are not: use notes, calls and reports. Keep effects within -4 to 4 and trust within -6 to 6, roughly zero across the options of a topic, and no option strictly better than the others. If a result says something happened, one of these makes it true.

A topic may only talk about what the player can know. If it leans on a story event, a project, a person or an earlier conversation, give it a `when`:

- `after`: a list; one of these must have happened. Names are finished story events (`eu-clean-port`), flags, finished conversations (`dialogue:eu:team-europe`), evening talks (`evening:1:sola`) or a day (`day:4`, for what Capital or the press tells everybody by then).
- `until`: a list; once one of these has happened, the topic is out of date.

A topic without `when` can come up on the first morning. Read it as somebody who has just got off the plane: people introduce themselves, and nothing is “again”.

Finished topics never repeat. `idle.json` gives each character a `warm` and a `cool` line (trust 50 and above, or below) for when nothing new is left.

## Escalating running gags

A gag that only comes back is furniture. Each time it returns, make it one step more official, as if a clerk had processed it since the last visit.

| Object               | Ladder                                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------------------------ |
| The decorative fern  | is in the way → gets a place card → gets a seat → gets a badge → gets a title                                |
| Attaché the goat     | is on the convoy → is on the manifest → gets meeting invitations → gets a vaccination card and a declaration |
| The Ambassador’s cat | takes the chair → is consulted → is evacuated in the Ambassador’s place → signs                              |
| Pavel’s red stapler  | is missing → has a checklist → has a reserved shelf → turns up in another institution                        |
| The parrot           | knows the password → holds a room booking → is asked for feedback                                            |
| The cheese           | is an asset → is a reserve → commutes between rooms, accredited to neither                                   |
| The Founding Mango   | has a parade → has priority → is named in footnotes “for drafting reasons”                                   |

Rules:

- One gag per scene, at most. Never explain it.
- Scenes can appear in any order and some are never seen, so every line must work for someone who has not met the object before.
- Gags are seasoning on a scene that already has a person wanting something. They are not the want.

## Length limits

Based on the existing content (measured in words).

| Item                     | Limit | Existing max        |
| ------------------------ | ----- | ------------------- |
| Event `title`            | 6     | 7                   |
| Event `text`             | 60    | 70 (most are 20-30) |
| Choice `label`           | 12    | 11                  |
| Choice `result`          | 30    | 27                  |
| Dialogue topic `context` | 35    |                     |
| Dialogue node `text`     | 30    |                     |
| Hospitality `title`      | 8     |                     |
| Hospitality `context`    | 40    |                     |
| Hospitality `text`       | 40    |                     |
| Email `subject`          | 10    |                     |
| Email `body`             | 40    | 29                  |
| Email option `text`      | 30    |                     |
| Press `headline`         | 6     | 5                   |
| Press `body`             | 40    | 33                  |

Shorter is nearly always funnier. Put the joke at the end of the sentence.

## Crises

A crisis (crises.json) is a telephone call with three things in trouble, and the player cannot save all of them.

- All three must be worth saving. If one is obviously disposable, there is no decision.
- The `text` is the caller speaking: what happened, in their voice, with one concrete image. Each `atRisk` line is the joke and names the thing that will break.
- Exactly one stake is `staff: true`: the person or team nobody at Capital would notice. Letting it go makes later rescues dearer.
- `savedText` and `lostText` say what happened, not what it cost. The game lists the costs itself.
- A scar `label` is a short motto for a permanent limit (“One socket at a time”). It is shown on the HUD weeks later, so it must make sense on its own.
- A `favourLabel` says what the favour does, starting with the person’s name.
- Limits in words: title 6, text 60, `atRisk` 20, saved and lost text 30, stake label 12.

## Jobs people are sent to

For “send people to jobs” (dispatch-*.json). Humor comes on top; the reader must first understand what is going on.

- A job text says who wants what, by when, and why it matters. The line below it says what happens if nobody goes, and starts with “If nobody goes:”.
- One fact per sentence, and short sentences. Name people by name or by what they do (“the harbour master”), and say “he” or “she” only when the name stands right before it.
- Do not lean on an earlier scene. If the goat, the diesel or the plaque comes back, say again in one sentence what it is.
- A result says what the colleague does, and then what this leads to. The joke comes out of that, at the end of the sentence. If the joke is cut, the reader must still know what happened.
- An answer is what the player says out loud, in at most ten words. No answer may be the obvious right one.
- Name in `things` what the text is about, so that the reader sees it before reading. If a result makes something new of it, name the new thing in the result.
- Words that a visitor would have to look up (démarche, note verbale, chargé) stay out of the jobs, the faxes and the flight.
- A fax says who wants what from the embassy, and every answer to it leads somewhere: a job, a line in tomorrow’s newspaper, a second fax or a memory.
- A first visit offers three ways: be kind and get nothing now, take something now, or something in between. What the person remembers is one plain fact about the player (“You asked him how he is.”), so that it can be read alone a day later. What they tell the adviser at the dinner names the speaker.
- Limits in words: job text 45, “If nobody goes” 17, why a colleague fits 12, each paragraph of a result 36, an answer 10, a fax 45, a memory 14, what a guest tells the adviser 32. The checker counts.
- The secretary explains what the player can do on this screen and what it costs, in at most three short sentences, and never comments on a decision.

## Setting rules

- **Bellaluxe** is the fictional player country and the embassy's home.
- **Ombrazia** is the fictional host country; **Port Hesperia** is where the embassy is.
- Call the group **the EU**. No membership numbers.
- Use real country names only for EU member states (as in the current cast: Germany, France, Malta, Sweden).
- Every other country is fictional and non-obvious. No thinly veiled real states.
- No real individuals, no real office holders, no real companies or newspapers. Satirical stand-ins for real brands are fine when the name is changed and the joke is on the habit, not the company: BlockBerry, Chirper, Chercheur.
- The default setting is around 2006: BlockBerry, fax, desktop computers. "Team Europe" is a deliberate anachronism, and so is Lucien's social-media vocabulary ("hashtag", "selfie", "goes viral"). Keep anachronisms deliberate and rare: one character's habit, not the setting.
- Other eras (1980s, around 2001, 2013, 2022) may be used when a chapter calls for them. Keep technology and vocabulary consistent with the era.

## Recurring comic devices

Reuse these. A running gag is a reward for the player who has been paying attention.

- **The reply-all.** One message reaches everyone, including the caterer.
- **The seating plan.** Rank, feuds and who must not sit near the press.
- **The non-paper.** A document that does not exist but must be circulated.
- **The démarche.** Delivered urgently, to someone who cannot act on it.
- **The 17.6% budget share.** Extended to speaking time, biscuits and credit.
- **Forms with version numbers.** v7.3, rev. B, "superseding the superseded draft".
- **"Taking note."** The diplomatic act of doing nothing, minuted.
- **The annex.** Where problems go to be filed, and where a stopwatch ends up.
- **The useful exchange of views.** Nobody changed their mind.

## Quote marks

Player-visible text mixes straight and typographic quotes. Do not fix it in bulk. When you write or edit a line, use typographic quotes (‘ ’ “ ”) and the typographic apostrophe (’).
