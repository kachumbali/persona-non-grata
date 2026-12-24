import type { DispatchPack, Job, Outcome, Sending } from "./types";

/** A tiny pack for the rules tests: two days, three colleagues, two people in town, invented jobs. */
const did = (got: string, effect: Partial<Outcome> = {}): Outcome => ({
  say: [`${got}.`],
  got,
  ...effect,
});
const sending = (got: string, effect: Partial<Sending> = {}): Sending => ({
  fit: "maybe",
  why: "Because.",
  ...did(got, effect),
});
const job = (id: string, extra: Partial<Job> = {}): Job => ({
  id,
  place: "office",
  title: `Do ${id}`,
  text: `Somebody wants ${id} today.`,
  skip: `If nobody goes: no ${id}.`,
  who: {
    ann: sending(`${id} by ann`),
    bob: sending(`${id} by bob`),
    cat: sending(`${id} by cat`),
  },
  you: {
    ask: { text: `What about ${id}?` },
    answers: [
      { say: "Yes.", then: "Yes it is.", got: `${id} yes`, c: 1 },
      { say: "No.", then: "No it is.", got: `${id} no`, o: -1 },
    ],
  },
  left: did(`no ${id}`),
  ...extra,
});

export const fixture = (): DispatchPack => ({
  people: {
    ann: { name: "Ann", role: "Officer", note: "Talks.", portrait: "npc-anselm" },
    bob: { name: "Bob", role: "Officer", note: "Walks.", portrait: "npc-pavel" },
    cat: { name: "Cat", role: "Officer", note: "Waits.", portrait: "npc-sola" },
    max: { name: "Max", role: "Intern", note: "Says yes.", portrait: "npc-maxim" },
    bea: { name: "Bea", role: "Minister", note: "Signs.", portrait: "npc-golf" },
    dan: { name: "Dan", role: "Captain", note: "Sails.", portrait: "npc-fixer" },
  },
  faces: ["diplomat-1", "diplomat-2"],
  places: {
    embassy: { name: "Embassy", x: 5, y: 5, picture: "embassy" },
    office: { name: "Office", x: 10, y: 10, picture: "embassy" },
    port: { name: "Port", x: 90, y: 20, picture: "town" },
  },
  numbers: {
    c: { name: "Capital", what: "Home.", levels: [{ to: 10, text: "Fine." }] },
    o: { name: "Ombrazia", what: "Here.", levels: [{ to: 10, text: "Fine." }] },
  },
  start: { c: 5, o: 5 },
  hello: { who: "cat", say: ["Hello."] },
  newspaper: "The Times",
  tips: [],
  jobs: [
    job("permit", {
      who: {
        ann: sending("A permit for a ship", { o: 1, set: { permit: "ship" } }),
        bob: sending("A permit", { o: -1, set: { permit: "ok" } }),
        cat: sending("A permit", { set: { permit: "ok" } }),
      },
      left: did("No permit", { set: { permit: "none" } }),
    }),
    job("diesel", {
      host: "max",
      things: ["barrels"],
      dark: true,
      who: {
        ann: sending("diesel by ann", { things: ["letter"], host: "cat", dark: false }),
        bob: sending("diesel by bob", { host: "" }),
        cat: sending("diesel by cat"),
      },
      left: did("No light", { c: -2, set: { power: "off" } }),
    }),
    job("story", { place: "port", left: did("Bad story", { c: -3, o: -6 }) }),
    job("permit-again", {
      when: { permit: "none" },
      left: did("Still no permit", { set: { permit: "none" } }),
    }),
    job("ship", { when: { permit: "ship" }, place: "port" }),
    job("lights", {
      when: { power: "off" },
      who: {
        ann: [
          { when: { permit: "ok" }, ...sending("Light, thanks to the permit") },
          sending("Light"),
        ],
        bob: sending("Light"),
        cat: sending("Light"),
      },
    }),
    job("road", {
      place: "port",
      host: "dan",
      again: { text: "Again: the road.", skip: "If nobody goes: too late." },
    }),
    job("chairs", {
      left: [{ when: { day: "2" }, ...did("no chairs on Day 2") }, did("no chairs")],
    }),
    job("errand", { when: { errand: "today" } }),
    job("nap"),
    job("tea"),
    job("bed", {
      who: {
        ann: sending("bed by ann"),
        bob: sending("bed by bob", { set: { fire: "yes" } }),
        cat: sending("bed by cat"),
      },
    }),
  ],
  days: [
    {
      day: 1,
      note: "Three jobs, two people.",
      team: ["ann", "bob"],
      you: 0,
      slots: 3,
      back: [],
      backMax: 0,
      fresh: ["permit", "diesel", "story"],
      pool: [],
      faxes: [],
      call: {
        from: "bob",
        after: 1,
        ask: { text: "A goat?" },
        things: ["goat"],
        answers: [
          {
            say: "Hire it.",
            then: "Hired.",
            got: "Goat hired",
            things: ["goat-badge"],
            set: { goat: "hired" },
          },
          { say: "Move it.", then: "Moved.", got: "Goat moved", set: { goat: "moved" } },
        ],
      },
      evening: [
        {
          who: "cat",
          wants: "She is tired.",
          say: ["I am tired."],
          answers: [
            { say: "Rest.", then: "She rests.", got: "Rested", tomorrow: { cat: "rested" } },
            { say: "Work.", then: "She works.", got: "Two jobs", tomorrow: { cat: "two" } },
          ],
        },
        {
          who: "ann",
          wants: "Cake.",
          say: ["I have cake."],
          things: ["cake"],
          answers: [
            {
              say: "Send it.",
              then: "Sent.",
              got: "Cake",
              set: { baker: "yes" },
              tomorrow: { cake: "yes" },
            },
          ],
        },
      ],
    },
    {
      day: 2,
      note: "The last day.",
      team: ["ann", "bob", "cat"],
      you: 2,
      slots: 4,
      back: ["permit-again", "ship", "lights"],
      backMax: 2,
      fresh: ["errand", "road", "chairs", "bed"],
      pool: ["nap", "tea"],
      faxes: [
        [
          { when: { goat: "moved" }, from: "The vet", subject: "Goat", text: "The goat is sad." },
          { from: "Capital", subject: "Hello", text: "Nothing to report." },
        ],
        [
          {
            when: { permit: "ship" },
            from: "Capital",
            subject: "Errand",
            text: "Run an errand for us today.",
            secret: true,
            answers: [
              { say: "No.", then: "They are sad.", got: "A sad Capital", c: -1 },
              {
                say: "Yes.",
                then: "They are happy.",
                got: "One more job",
                set: { errand: "today" },
              },
            ],
          },
        ],
      ],
      call: {
        from: "ann",
        after: 2,
        ask: [
          { when: { goat: "hired" }, text: "The goat is here. Ready?" },
          { text: "Is everything ready?" },
        ],
        answers: [
          { say: "Yes.", then: "Good.", got: "Said yes", set: { told: "yes" } },
          {
            when: { goat: "hired" },
            say: "Ask the goat.",
            then: "It nods.",
            got: "Asked",
            set: { told: "goat" },
          },
          {
            when: { goat: "moved" },
            say: "No.",
            then: "Pity.",
            got: "Said no",
            set: { told: "no" },
          },
        ],
        away: {
          who: "max",
          late: "Max finds you and hands you the phone.",
          outcomes: [
            {
              when: { cake: "" },
              say: ["Max says yes."],
              got: "Max said yes",
              set: { told: "max" },
            },
          ],
        },
      },
      evening: [],
      paper: {
        main: [
          { when: { permit: "ship" }, head: "SHIP", text: "A ship is expected." },
          { head: "NOTHING", text: "Nothing happened.", got: "A quiet day", o: 1 },
        ],
        small: [[{ when: { goat: "hired" }, head: "GOAT", text: "A goat has a job." }]],
      },
    },
  ],
  contacts: [
    {
      who: "bea",
      place: "office",
      check: "plane",
      meetings: [
        {
          id: "bea-angry",
          when: { "mood.bea": "bad" },
          ask: { text: "“You again,” says Bea." },
          answers: [
            {
              say: "Sorry.",
              then: "She nods.",
              got: "Peace",
              memory: { who: "bea", what: "You said sorry.", likes: 2 },
            },
            { say: "Yes, me.", then: "She sighs.", got: "A sigh", o: -1 },
          ],
        },
        {
          id: "bea-friend",
          when: { "mood.bea": "good" },
          ask: { text: "“What can I do for you?” asks Bea." },
          answers: [
            {
              say: "Sign the permit.",
              when: { permit: ["", "ship", "none"] },
              then: "She signs it.",
              got: "A permit",
              set: { permit: "ok" },
            },
            { say: "Nothing.", then: "She smiles.", got: "A smile", o: 1 },
            { say: "Coffee.", then: "She pours it.", got: "Coffee" },
          ],
        },
        {
          id: "bea-first",
          things: ["letter"],
          ask: { text: ["Bea looks up.", "“What do you want?” she asks."] },
          answers: [
            {
              say: "Nothing.",
              then: "Nobody has ever said that.",
              got: "A friend",
              memory: {
                who: "bea",
                what: "You wanted nothing.",
                likes: 1,
                tells: { text: "“Wanted nothing,” says Bea.", c: 1 },
              },
            },
            {
              say: "Two things.",
              then: "She counts.",
              things: ["page"],
              more: {
                ask: [
                  { when: { goat: "hired" }, text: "“Is one of them a goat?”" },
                  { text: "“Which two?”" },
                ],
                answers: [
                  {
                    say: "Your chair.",
                    then: "She stands up.",
                    got: "A chair",
                    c: 1,
                    memory: {
                      who: "bea",
                      what: "You took her chair.",
                      likes: -1,
                      tells: { text: "“Took my chair,” says Bea.", c: -1 },
                    },
                  },
                  { say: "I forgot.", then: "She laughs.", got: "A laugh", o: 1 },
                ],
              },
            },
          ],
        },
      ],
    },
    {
      who: "dan",
      place: "port",
      check: "light",
      meetings: [
        {
          id: "dan-first",
          ask: { text: "“Ahoy,” says Dan." },
          answers: [
            {
              say: "Ahoy.",
              then: "He salutes.",
              got: "A salute",
              memory: {
                who: "dan",
                what: "You said ahoy.",
                likes: 1,
                tells: { text: "“Ahoy,” says Dan." },
              },
            },
            { say: "Hello.", then: "He is hurt.", got: "Nothing", o: -1 },
          ],
        },
      ],
    },
  ],
  extras: [
    { when: { cat: "rested" }, who: "cat", say: "She is rested.", o: 1 },
    { when: { cake: "yes" }, place: "office", say: "The cake is gone.", o: 1 },
  ],
  capacities: [{ who: "cat", when: { cat: "two" }, jobs: 2 }],
  checks: [
    {
      id: "plane",
      label: "Plane",
      fact: "permit",
      states: {
        "": { text: "No permit yet", mark: "open", note: "?" },
        ok: { text: "Signed", mark: "ok", note: "Landed." },
        ship: { text: "For a ship", mark: "odd", note: "Tied up." },
        none: { text: "No permit", mark: "bad", note: "Came by bus." },
      },
    },
    {
      id: "light",
      label: "Light",
      fact: "power",
      states: {
        "": { text: "On", mark: "ok", note: "Bright." },
        off: { text: "Off", mark: "bad", note: "Dark." },
      },
    },
  ],
  visit: [
    {
      id: "landing",
      title: "The landing",
      place: "port",
      face: "ann",
      lines: [
        [
          { when: { permit: "ok" }, text: "She lands.", things: ["plane"] },
          { when: { permit: "ship" }, text: "She is tied up.", face: "bob" },
          { text: "She comes by bus.", c: -1 },
        ],
        [{ when: { goat: "hired" }, text: "The goat waves.", things: ["goat-badge"] }],
      ],
      question: {
        ask: { text: "Is that your goat?" },
        answers: [
          { say: "Yes.", then: "She nods.", got: "Honest", c: 1 },
          { say: "No.", then: "The goat is hurt.", got: "A lie", c: -1 },
        ],
      },
    },
    {
      id: "fire",
      title: "The fire",
      place: "port",
      face: "bob",
      when: { fire: "yes" },
      lines: [[{ text: "It burns." }]],
    },
    {
      id: "dark",
      title: "The light",
      place: "office",
      face: "cat",
      lines: [[{ when: { power: "off" }, text: "It is dark.", dark: true }]],
    },
    {
      id: "bye",
      title: "Goodbye",
      place: "office",
      face: "cat",
      lines: [
        [{ text: "She goes." }],
        [
          { when: { ready: "all" }, text: "All was ready." },
          { when: { ready: "most" }, text: "Most was ready." },
          { when: { ready: "few" }, text: "Little was ready." },
        ],
      ],
    },
  ],
  verdicts: [
    { good: 2, stamp: "READY", say: { text: "Come." } },
    { good: 1, stamp: "ALMOST", say: { text: "Come later." } },
    { stamp: "NO", say: { text: "Stay at home." } },
  ],
  fired: {
    c: { title: "Called home", who: "ann", place: "office", say: ["Pack."], got: "Called home" },
    o: { title: "Persona non grata", who: "bob", place: "office", say: ["Go."], got: "Expelled" },
  },
});
