# Release notes

## Picture first, 22 December 2026

Player feedback: too much to read on the screen.

### What changed for players

- **The town and the rooms fill the screen.** Tap a building, a person or a device. A mark over it says that something is waiting there.
- **One line at the top says what to do next.** The arrow beside it shows two more.
- **One bar at the bottom:** your standing with HQ and the host, Diplo-Points, money, the day, the phone, the ministerial visit and the end of the block. A meter that moves shows by how much.
- **Conversations show a large face, one line and your answers.** The cost of an answer is drawn as gems, and the result is stamped underneath.
- **No welcome briefing.** Colleagues explain one thing at a time, in one sentence. The full briefing is still in the BlockBerry mail.
- **The first call rings** on the town map instead of covering it, and the press review waits on the phone on Day 1.
- **The press review is a newspaper:** headlines first, tap one to read it.
- **“Let Personnel decide”** fills in the character form with one click.

### Known and accepted

- Mail, the staff diary and the planning desk keep their old layout. They are the next step.

## Crises, 22 December 2026

### What changed for players

- **Four times in a posting, the telephone rings with three problems at once.** You can save one or two of them, never all three.
- **Losses last.** Some put a permanent ceiling on your standing with HQ or the host, shown as a notch on the orbs. Letting your own staff down makes every later rescue dearer.
- **Favours matter.** Somebody who owes you one can save a thing for free.
- **A promotion now also needs staff morale of 20,** beside HQ 65 and host 50. The game shows all three where it matters, and the debrief says what was missing.
- **A warning the day before,** a line per loss in the recap, and “What you let go” in the debrief.

### Known and accepted

- In simulated games, attentive players are now promoted about 8 times out of 10 (it was nearly always). Real players may differ.
- A player who neglects Capital is replaced more often than before.

## Meaningful choices, 21 December 2026

Player feedback: still a bit lost, people in the wrong places, dialogues that led nowhere.

### What changed for players

- **"What now?"** sits under the header with up to three next steps, each a button that takes you straight there. In a quiet evening it suggests somebody to talk to or dine with.
- **People keep hours.** Nobody is talked to, sent to or met where they are not. Closed offices say when they open. The bar fills from midday.
- **Conversations have consequences.** The game lists what a reply changes before you leave. Practical help makes a mission step cheaper. Many choices come back one to three days later.
- **Finished topics no longer repeat.** People with nothing new make small talk, warmer or cooler depending on trust.
- **The end of a block explains itself:** causes first, then the rest.
- **236 lines rewritten** for sharper, more varied jokes. Running gags now escalate instead of repeating.
- **Phones:** everyone in a room can be reached by swiping the row of portraits, and the red pop-up button no longer covers your Diplo-Points.

### Known and accepted

- **Attentive play is still too safe.** Balance still waits for human playtests.
- **A choice on the last days** may have no time left to come back.

## Stabilization, 17 November 2026

A feature freeze to make the existing game consistent and dependable. No new systems were added.

### What changed for players

- **Colleague pop-ups** ask for confirmation when an assignment displaces routine duties, including its fatigue and backlog consequences.

- **Pop-ups make sense where they appear.** Every pop-up is now a phone call, a message or a visit at your door, and says so in its heading. A visit while you are away from the embassy arrives as a note. Scenes that only work in a room were rewritten or moved.
- **People and places have more substance.** Everyone in "Who is who" has a short biography. Each place has a description, its regulars and a line on what it is like at each time of day.
- **All text was read and corrected.** Dialogues, story events, gossip, mail, démarches, invitations and the press were checked against a cast and places reference. More than 100 fixes, including:
  - language options that all shared one answer;
  - dates after 2006;
  - repeated jokes;
  - jokes that came close to aiming at nationality or accent;
  - the visiting Minister's pronoun;
  - Bianca's rank;
  - three pieces of gossip that shared one misheard version.
- **Options you cannot afford** are greyed out with the reason underneath, instead of doing nothing when clicked.
- **Phones:**
  - The header is one compact row, with the extra buttons in a menu.
  - The first-day checklist starts collapsed.
  - Nothing hides behind the bottom bar.
- **Waiting mail** shows as a count inside the fax and PC labels.
- **The planning desk** shows the current block's agenda, one money line and a collapsible staff list.
- **Saves:**
  - A damaged save slot no longer wipes the other slots. It is kept as a backup and the title screen says so.
  - Saves from every earlier version load.
- **If a screen crashes,** you see a short message with "Back to the title screen" and "Copy error report". Your save is not touched.
- **Small text fixes from a hand playtest:** colleague names instead of internal ids in reports, plurals, and an accurate place for each agenda item.

### Known and accepted

- **Attentive play is too safe.** Simulated careful players are promoted in 98–100% of games. Balance changes wait for more human playtests. See `docs/BALANCE_REPORT.md`.
- **Goodwill meters reach 100 by mid-chapter** for careful players, so late gains do nothing. Same decision as above.
- **The first "Personnel file amended" quirk can arrive on Day 1** for a character who makes formal choices from the start. It works as designed, but feels early. Review with the balance work.
- **Deliberate choices:**
  - Lucien's social-media words ("hashtag", "selfie") are a deliberate anachronism.
  - BlockBerry, Chirper and Chercheur are deliberate satirical brands.
  - Quote marks are made consistent as text is edited, not in bulk.
- **The scripted browser playthrough (`npm run playthrough`)** checks for crashes and broken text. Its fixed playing style loses the chapter early, so it does not cover Day 15 or the debrief.

### How to report a problem

Note the day, the block and what you clicked. If the game shows the crash screen, press "Copy error report" and paste it into your note. Screenshots help, especially on phones.

### For developers

- `npm run playthrough`: a scripted 15-day browser run with a findings report in `docs/PLAYTHROUGH_REPORT.md`.
- `npm run sim:check`: the full simulation thresholds. They also run on every push.
- `docs/CAST.md` and `docs/PLACES.md` are the reference for every text change. Audit findings are in `docs/audit/`.
