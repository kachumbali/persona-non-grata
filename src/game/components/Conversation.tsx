import { eligible, gateLabel, needsInterpreter, withInterpreter } from "../character";
import { computeStats } from "../rules";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription } from "@/components/ui/dialog";
import { campaign, type PendingDecision, type StoryChoice } from "../rules";
import { describeConsequences } from "../aftermath";
import {
  conversationDp,
  doneTopics,
  idleLine,
  missionPointer,
  moodOpener,
  pickTopic,
  splitEffects,
  topicsFor,
  type TalkChoice,
} from "../dialogues";
import { checkQueue, useGame } from "../store";
import { characterOf, VISIT_DP, visitable, teamPack } from "../team";
import { capacityLedger, firstName, staffDuty, STAFF_DP } from "../economy";
import { InterpreterSelect } from "./InterpreterSelect";
import { Answer, TalkSheet } from "./TalkSheet";
import { REPUTATIONS } from "../personnel";
import { relationshipState } from "../relationships";

/** A conversation in its own window; each character raises their own topics. */
export function Conversation() {
  const g = useGame();
  const [node, setNode] = useState("");
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState<{ text: string; dp: number; lines: string[] } | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [interpreter, setInterpreter] = useState("");
  useEffect(() => {
    setNode("");
    setNotice("");
    setResult(null);
    setConfirm(null);
  }, [g.selectedNpc, g.block]);
  const npc = campaign().characters.find((c) => c.id === g.selectedNpc);
  if (!npc) return null;
  const done = doneTopics(g);
  const pendingTopic = g.pending
    .map((p) => p.dialogueTopic)
    .find((key) => key?.startsWith(`${npc.id}:`))
    ?.slice(npc.id.length + 1);
  // Keep showing the exchange that was just queued instead of switching to the next fresh topic.
  const topic = pendingTopic
    ? topicsFor(npc.id).find((item) => item.id === pendingTopic)
    : pickTopic(npc.id, g.day, g.block, done);
  const trust = g.colleagues[npc.id]?.trust ?? 50;
  // With no new topic there is small talk; the generic opening serves characters without any.
  const idle = topic ? undefined : idleLine(npc.id, trust);
  const generic = campaign().dialogue as Record<string, { text: string; choices: StoryChoice[] }>;
  const current = topic
    ? topic.nodes[node || topic.start]
    : idle
      ? { text: idle, choices: [] as StoryChoice[] }
      : generic[node || "opening"];
  if (!current) return null;
  const choices = current.choices as TalkChoice[];
  const pointer = idle ? missionPointer(npc.id, g) : undefined;
  const contact = g.team && Object.keys(teamPack().people).find((id) => characterOf(id) === npc.id);
  const sitDown = !!g.team && !!contact && visitable(teamPack(), g.team, contact);
  const staff = npc.location === "embassy";
  const ledger = capacityLedger(g.pending, g.block).find((row) => row.id === npc.id);
  const assigned = g.pending.filter((p) => p.worker === npc.id || p.partner === npc.id);
  const isStart = !node || node === topic?.start || node === "opening";
  const greeting = g.storyFlags.includes(`refused-favour-${npc.id}`)
    ? npc.refusalGreeting
    : undefined;
  const reputationGreeting = g.personnel.reputations
    .map(
      (id) =>
        REPUTATIONS.find((rep) => rep.id === id)?.greeting?.[relationshipState(trust)] ??
        REPUTATIONS.find((rep) => rep.id === id)?.greeting?.["neutral"],
    )
    .find(Boolean);
  const mood = isStart ? (greeting ?? reputationGreeting ?? moodOpener(trust, npc.traits)) : "";
  const spoken = current.text.replace("{line}", npc.line);
  const decisionId = `conversation-${npc.id}-${topic?.id ?? "general"}`;
  const queued = g.pending.some((p) => p.id === decisionId);
  const decisionFor = (choice: TalkChoice): PendingDecision => {
    const { meters, energy, cash } = splitEffects(choice.effects);
    return {
      id: decisionId,
      kind: "dialogue",
      timeCost: conversationDp(choice),
      cashCost: cash || undefined,
      source: `Conversation with ${npc.name}`,
      text: choice.result ?? "Conversation completed.",
      effects: meters,
      worker: npc.id,
      dialogueTopic: topic ? `${npc.id}:${topic.id}` : undefined,
      flag: choice.flag,
      favour: choice.favour,
      teaches: choice.teaches,
      groundwork: choice.groundwork,
      trust: choice.trust,
      pair: choice.pair,
      pairTarget: choice.pairTarget,
      formal: choice.formal,
      traitChoice: choice.requiresTrait,
      languageGate: choice.requiresLanguage,
      interpreter:
        choice.requiresLanguage &&
        (g.character?.languages?.[choice.requiresLanguage.language] ?? 0) === 0
          ? interpreter || undefined
          : undefined,
      counts: choice.counts,
      statDrift: choice.statDrift,
      score: choice.score,
      composure: 3,
      energy: energy || undefined,
    };
  };
  /**
   * Queue a decision. When it only fails because the colleague has routine duties, ask first and
   * queue it on the second click.
   */
  const commit = (key: string, decision: PendingDecision, done: () => void) => {
    const needsDp = (decision.timeCost ?? 0) > 0;
    const error = checkQueue(g, decision).error;
    const routine = needsDp && /has routine duties this block\./.test(error ?? "");
    const allowed = routine && !checkQueue(g, { ...decision, overload: true }).error;
    if (allowed && confirm !== key) {
      setConfirm(key);
      setNotice("");
      return;
    }
    const ok = g.queue(allowed ? { ...decision, overload: true } : decision);
    setConfirm(null);
    setNotice(ok ? "" : useGame.getState().planError);
    if (ok) done();
  };
  const choose = (key: string, choice: TalkChoice) => {
    if (choice.next) {
      setNode(choice.next);
      setConfirm(null);
      return;
    }
    commit(key, decisionFor(choice), () =>
      setResult({
        text: choice.result ?? "The exchange is noted.",
        dp: conversationDp(choice),
        lines: describeConsequences(choice, npc.id, {
          traits: g.character?.traits ?? [],
          progress: g.missionSteps,
        }),
      }),
    );
  };
  const confirmation = (key: string, yes: () => void) =>
    confirm === key && (
      <div className="px-1 text-sm">
        <p>
          {firstName(npc.id)} has routine duties this block. Assign them anyway? This causes fatigue
          and backlog.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" onClick={yes}>
            Yes, assign
          </Button>
          <Button size="sm" variant="outline" onClick={() => setConfirm(null)}>
            Cancel
          </Button>
        </div>
      </div>
    );
  const sendGossip = (item: NonNullable<ReturnType<typeof campaign>["gossip"]>[number]) =>
    commit(
      `gossip-${item.id}`,
      {
        id: `gossip-${item.id}`,
        kind: "dialogue",
        source: "Gossip",
        text: g.knownFacts.includes(`gossip-garbled:${item.id}`)
          ? (item.garbled ?? item.text)
          : item.text,
        effects: {},
        timeCost: 1,
        worker: npc.id,
        gossipId: item.id,
        gossipAction: item.subject === npc.id ? "deny" : "pass",
      },
      () => setNotice("Added to the current block."),
    );
  return (
    <Dialog open onOpenChange={(open) => !open && g.selectNpc(null)}>
      <TalkSheet portrait={npc.portrait} title={npc.name} subtitle={`${npc.role} · Trust ${trust}`}>
        <div aria-label="Conversation">
          {!result && isStart && (topic?.context || mood) && (
            <p className="talk-aside">{topic?.context || mood.trim()}</p>
          )}
          <DialogDescription className="talk-line" data-answered={!!result}>
            “{spoken}”
          </DialogDescription>
          {pointer && <p className="mb-2 text-sm">{pointer}</p>}
          {result ? (
            <div role="status">
              <p className="talk-result">{result.text}</p>
              <p className="sr-only">What this changes</p>
              <ul className="talk-changes">
                {result.lines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
                {!result.lines.length && <li>Nothing beyond the minutes.</li>}
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">
                {result.dp ? "1 DP committed." : "No DP spent."} It takes effect at the end of this
                block.
              </p>
            </div>
          ) : (
            <>
              {needsInterpreter(choices, g.character?.languages) && (
                <InterpreterSelect value={interpreter} onChange={setInterpreter} />
              )}
              {queued && (
                <p className="mb-2 text-sm text-muted-foreground">
                  You have answered. It takes effect at the end of this block.
                </p>
              )}
              <div className="flex flex-col gap-1">
                {sitDown && isStart && (
                  <Answer
                    dp={VISIT_DP}
                    onClick={() => {
                      if (g.visitPerson(npc.id)) g.selectNpc(null);
                      else setNotice(useGame.getState().planError);
                    }}
                  >
                    Sit down for a real talk
                  </Answer>
                )}
                {choices.some(
                  (choice) =>
                    choice.requiresLanguage &&
                    (g.character?.languages?.[choice.requiresLanguage.language] ?? 0) === 0,
                ) && (
                  <Answer
                    dp={0}
                    disabled={queued}
                    onClick={() =>
                      choose("smile", {
                        label: "Smile and nod",
                        result:
                          "You smile and nod. The official leaves with a less certain impression of your position.",
                        trust: -1,
                        effects: { goodwill: -1 },
                      })
                    }
                  >
                    Smile and nod
                  </Answer>
                )}
                {choices
                  .filter((c) =>
                    eligible(
                      c,
                      g.character?.traits ?? [],
                      computeStats(g.character?.traits ?? [], g.character?.statDrift),
                      g.personnel.reputations,
                      withInterpreter(c, g.character?.languages, interpreter),
                    ),
                  )
                  .map((c) => (
                    <div key={c.label} className="flex flex-col gap-1">
                      <Answer
                        dp={conversationDp(c)}
                        extra={!c.next && c.effects?.["money"] ? ` · ƒ${-c.effects["money"]}` : ""}
                        disabled={queued}
                        onClick={() => choose(c.label, c)}
                      >
                        {gateLabel(c)}
                        {c.label}
                        {c.requiresLanguage &&
                        !interpreter &&
                        (g.character?.languages?.[c.requiresLanguage.language] ?? 0) <
                          c.requiresLanguage.min
                          ? " · risky attempt"
                          : ""}
                      </Answer>
                      {confirmation(c.label, () => choose(c.label, c))}
                    </div>
                  ))}
              </div>
            </>
          )}
          {notice && (
            <p role="alert" className="mt-2 text-sm">
              {notice}
            </p>
          )}
          <div className="mt-3">
            {(campaign().gossip ?? [])
              .filter(
                (item) =>
                  g.knownFacts.includes(`gossip:${item.id}`) &&
                  !g.storyFlags.some((flag) => flag.startsWith(`gossip:${item.id}:`)),
              )
              .map((item) => (
                <div key={item.id} className="mb-2 border border-border p-2 text-sm">
                  <p>
                    {g.knownFacts.includes(`gossip-garbled:${item.id}`)
                      ? (item.garbled ?? item.text)
                      : item.text}
                  </p>
                  <p className="text-muted-foreground">
                    Keep this to yourself, or discuss it with {npc.name}.
                  </p>
                  <Button size="sm" variant="outline" onClick={() => sendGossip(item)}>
                    {item.subject === npc.id ? "Deny hearing it" : "Pass it on"} · 1 DP
                  </Button>
                  {confirmation(`gossip-${item.id}`, () => sendGossip(item))}
                </div>
              ))}
            {g.personnel.reputations.map((id) => {
              const rep = REPUTATIONS.find((item) => item.id === id);
              if (!rep?.unlocks || g.storyFlags.includes(`reputation-used:${id}:${npc.id}`))
                return null;
              const key = `reputation-${id}-${npc.id}`;
              const refer = () =>
                commit(
                  key,
                  {
                    id: key,
                    kind: "dialogue",
                    source: `Reputation · ${rep.name}`,
                    text: rep.description,
                    effects: {},
                    timeCost: 1,
                    worker: npc.id,
                    trust: 1,
                    flag: `reputation-used:${id}:${npc.id}`,
                  },
                  () => setNotice("Added to the current block."),
                );
              return (
                <div key={id} className="mb-2">
                  <Button
                    variant="outline"
                    className="h-auto w-full whitespace-normal text-left"
                    onClick={refer}
                  >
                    [{rep.name}] Refer to your reputation · 1 DP
                  </Button>
                  {confirmation(key, refer)}
                </div>
              );
            })}
          </div>
          {staff && (
            <div className="mt-2 text-xs" aria-label={`${npc.name} workload`}>
              {g.block !== 3 &&
                (ledger?.used ?? 0) >= STAFF_DP &&
                choices.some((choice) => conversationDp(choice) > 0) && (
                  <p className="text-destructive">
                    Fully booked for practical work: remove an existing assignment, or choose a free
                    reply.
                  </p>
                )}
              <details>
                <summary className="cursor-pointer text-muted-foreground">Workload</summary>
                <p>
                  {g.block === 3 ? (
                    "Off duty this evening; casual replies remain free."
                  ) : (
                    <>
                      <strong>Routine work:</strong> {staffDuty(npc.id)} · {ledger?.baseline ?? 0}{" "}
                      of {STAFF_DP} staff DP. {ledger?.free ?? 0} DP free this block.
                    </>
                  )}
                </p>
                {assigned.length > 0 && (
                  <p>
                    <strong>Already assigned:</strong> {assigned.map((p) => p.source).join(", ")}.
                  </p>
                )}
              </details>
            </div>
          )}
          <Button
            variant={result ? "default" : "ghost"}
            size="sm"
            className="mt-2"
            onClick={() => g.selectNpc(null)}
          >
            Leave
          </Button>
        </div>
      </TalkSheet>
    </Dialog>
  );
}
