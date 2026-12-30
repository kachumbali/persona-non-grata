import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { gateLabel, withInterpreter } from "../character";
import { firstName, money, playerCapacity, playerTime } from "../economy";
import { groundworkBy, groundworkDp } from "../groundwork";
import {
  nextStep,
  routeContext,
  routeStatus,
  stepCash,
  stepContext,
  stepLabel,
  stepsDone,
  stepsOf,
  stepStatus,
} from "../mission";
import { campaign, missionTasks, type PendingDecision } from "../rules";
import { foresee, useGame } from "../store";
import { useUi } from "../ui";
import {
  appointment,
  DRIVER_FEE,
  EXPRESS_FEE,
  helpersFor,
  ownTime,
  stepWork,
  type StepWork,
} from "../visit-plan";
import { CommitmentLine } from "./Commitment";
import { FaceChoice } from "./FaceChoice";
import { faceOf } from "../faces";
import { InterpreterSelect } from "./InterpreterSelect";
import { MoneyDesk } from "./MoneyDesk";
import { Refusal } from "./Refusal";
import { TickBox } from "./TickBox";
import "./choices.css";

const useDpLeft = () => {
  const g = useGame();
  const total = playerCapacity(g.character, g.energy, g.composure, g.alcohol, g.hangover).total;
  return total - g.pending.reduce((n, p) => n + playerTime(p), 0);
};

/** Preparing the Minister's visit: a task, the next step, and who does it. */
export function VisitPlan() {
  const g = useGame();
  const away = g.location !== "embassy";
  const work = g.pending.filter((p) => p.kind === "work" && p.id !== "rest");
  return (
    <section aria-label="Visit plan" className="visit-plan">
      {away ? <Appointment /> : <Steps />}
      {work.length > 0 && (
        <div>
          <h3 className="mb-1 text-lg font-bold">Planned for now</h3>
          <ul className="plan-list">
            {work.map((p) => (
              <li key={p.id}>
                <CommitmentLine decision={p} />
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-11"
                  aria-label={`Remove ${p.source}`}
                  onClick={() => g.removeDecision(p.id)}
                >
                  <Trash2 className="size-5" />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <MoneyDesk />
    </section>
  );
}

/** Queue a decision; the answer is shown beside the button that asked for it. */
function useQueue() {
  const g = useGame();
  const [notice, setNotice] = useState("");
  const [done, setDone] = useState("");
  useEffect(() => {
    setNotice("");
    setDone("");
  }, [g.block, g.day]);
  const add = (decision: PendingDecision, thanks: string) => {
    const ok = g.queue(decision);
    setNotice(ok ? "" : useGame.getState().planError);
    setDone(ok ? thanks : "");
  };
  const clear = () => {
    setNotice("");
    setDone("");
  };
  const line = (
    <>
      {notice && <Refusal>{notice}</Refusal>}
      {done && (
        <p role="status" className="font-bold">
          {done}
        </p>
      )}
    </>
  );
  return { add, clear, line };
}

function Steps() {
  const g = useGame();
  const tasks = missionTasks();
  const stateOf = (id: string) => {
    const step = nextStep(g.missionSteps, id);
    if (!step) return { step, state: "done" as const };
    if (g.pending.some((p) => p.task === id && p.step === step.id))
      return { step, state: "planned" as const };
    const status = stepStatus(stepContext(g), id, step.id);
    return status.state === "blocked"
      ? { step, state: "blocked" as const, reason: status.reason }
      : { step, state: "ready" as const };
  };
  const [task, setTask] = useState(
    () => Object.keys(tasks).find((id) => stateOf(id).state === "ready") ?? Object.keys(tasks)[0]!,
  );
  const [worker, setWorker] = useState("self");
  const focus = useUi((u) => u.taskFocus);
  useEffect(() => {
    if (!focus) return;
    setTask(focus.task);
    setWorker(focus.worker);
    useUi.getState().clearTask();
  }, [focus]);
  const WORDS = { done: "All done", planned: "Planned for now", ready: "Can be done now" };
  const now = stateOf(task);
  return (
    <>
      <div role="group" aria-labelledby="plan-what" className="choice">
        <h4 id="plan-what">What?</h4>
        <div className="plan-tiles">
          {Object.entries(tasks).map(([id, label]) => {
            const { state, reason } = stateOf(id);
            const total = stepsOf(id).length;
            const done = stepsDone(g.missionSteps, id);
            return (
              <button
                key={id}
                type="button"
                className="plan-tile"
                aria-pressed={task === id}
                onClick={() => {
                  setTask(id);
                  setWorker("self");
                }}
              >
                <strong>{label}</strong>
                <span
                  className="visit-bar"
                  role="img"
                  aria-label={`${done} of ${total} steps done`}
                >
                  {Array.from({ length: total }, (_, i) => (
                    <span key={i} data-on={i < done} />
                  ))}
                </span>
                <span>{state === "blocked" ? `Not yet: ${reason}` : WORDS[state]}</span>
              </button>
            );
          })}
        </div>
      </div>
      {now.step && (
        <NextStep
          key={`${task}.${now.step.id}`}
          task={task}
          step={now.step}
          blocked={now.state === "blocked" ? now.reason : undefined}
          planned={now.state === "planned"}
          worker={worker}
          onWorker={setWorker}
        />
      )}
      {!now.step && <p className="plan-next">Every step of this is done.</p>}
    </>
  );
}

function NextStep({
  task,
  step,
  blocked,
  planned,
  worker,
  onWorker,
}: {
  task: string;
  step: StepWork["step"];
  blocked: string | undefined;
  planned: boolean;
  worker: string;
  onWorker: (id: string) => void;
}) {
  const g = useGame();
  const left = useDpLeft();
  const [routeId, setRouteId] = useState("");
  const [partner, setPartner] = useState("");
  const [interpreter, setInterpreter] = useState("");
  const [express, setExpress] = useState(false);
  const [overload, setOverload] = useState(false);
  const { add, clear, line } = useQueue();
  const label = stepLabel(step, task, g.setbacksApplied);
  const waysOf = (step.routes ?? []).map((route) => {
    const ctx = routeContext(g, task, step.id);
    ctx.languages = withInterpreter(route, ctx.languages, interpreter);
    return { route, status: routeStatus(route, ctx) };
  });
  const open = waysOf.filter((w) => w.status.state === "available");
  const route = step.routes
    ? (open.find((w) => w.route.id === routeId)?.route ?? open[0]?.route)
    : undefined;
  const self = worker === "self";
  const cash = route?.cash ?? (step.routes ? 0 : stepCash(step, task, g.setbacksApplied));
  const time = ownTime(g, { task, step, route, express });
  const full = ownTime({ storyFlags: [] }, { task, step, route, express });
  const helper = groundworkBy(g.storyFlags, task, step.id);
  const helpers = helpersFor(g, task, step, partner || undefined);
  const chosen = helpers.find((h) => h.id === worker);
  const skilled = helpers.filter((h) => h.skilled && !h.problem);
  const evening = g.block === 3;
  const needsInterpreter = step.routes?.some(
    (r) => r.requiresLanguage && (g.character?.languages?.[r.requiresLanguage.language] ?? 0) === 0,
  );
  const decision = stepWork(g, {
    task,
    step,
    worker,
    partner,
    route,
    interpreter: needsInterpreter ? interpreter : undefined,
    express,
    overload,
  });
  const ask = !self && !!chosen && foresee(g, { ...decision, overload: false }).ask;
  if (planned || blocked)
    return (
      <p className="plan-next">
        <strong>{label}</strong>
        {planned ? "This is planned for this part of the day." : `Not yet: ${blocked}.`}
      </p>
    );
  return (
    <>
      <p className="plan-next" aria-label="Next step">
        <strong>{label}</strong>
        {cash > 0 &&
          `It costs ${money(cash)}, from ${route?.fromGeneralFunds ? "your free money" : "the money that is kept for the visit"}. `}
        {time < full &&
          `Half of it is prepared${helper ? ` with ${firstName(helper)}` : ""}: ${full} → ${time} DP.`}
      </p>
      {evening ? (
        <Refusal>The offices are closed in the evening. Come back tomorrow morning.</Refusal>
      ) : (
        <>
          {step.routes && (
            <div role="group" aria-labelledby="plan-how" className="choice">
              <h4 id="plan-how">How? Only you can do this step.</h4>
              <div className="plan-ways">
                {waysOf.map(({ route: way, status }) => (
                  <button
                    key={way.id}
                    type="button"
                    className="plan-way"
                    disabled={status.state !== "available"}
                    aria-pressed={route?.id === way.id}
                    onClick={() => {
                      setRouteId(way.id);
                      clear();
                    }}
                  >
                    <strong>
                      {status.state === "undiscovered"
                        ? "There may be another way"
                        : `${gateLabel(way)}${way.label}`}
                    </strong>
                    <span>
                      {status.state === "available"
                        ? `${groundworkDp(way.dp, g.storyFlags, task, step.id)} DP, ${way.cash ? money(way.cash) : "no money"}, ${way.days} ${way.days === 1 ? "day" : "days"}`
                        : status.state === "blocked"
                          ? status.reason
                          : status.state === "expired"
                            ? "Too late for this"
                            : "Somebody in town knows it"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {needsInterpreter && <InterpreterSelect value={interpreter} onChange={setInterpreter} />}
          {!step.routes && (
            <FaceChoice
              title="Who?"
              value={worker}
              onChange={(id) => {
                onWorker(id);
                if (id === partner || id === "self") setPartner("");
                setOverload(false);
                clear();
              }}
              faces={[
                {
                  id: "self",
                  name: "You",
                  portrait: g.character?.portrait ?? "",
                  note: `${time} DP of your time`,
                },
                ...helpers
                  .filter((h) => h.skilled || !h.problem || h.id === worker)
                  .sort((a, b) => Number(!!a.problem) - Number(!!b.problem))
                  .map((h) => ({
                    ...faceOf(h.id),
                    problem: h.problem,
                    note: h.skilled ? "Knows this work" : "With a partner",
                  })),
              ]}
            />
          )}
          {!step.routes && helpers.some((h) => !h.skilled) && (
            <p className="text-sm">
              Your other colleagues do not know this work. They can only help as a partner.
            </p>
          )}
          {!self && !step.routes && (
            <FaceChoice
              title="With a partner? (not necessary)"
              value={partner}
              onChange={(id) => {
                setPartner(id === partner ? "" : id);
                clear();
              }}
              faces={helpersFor(g, task, step, worker)
                .filter((h) => h.id !== worker && !h.problem)
                .map((h) => ({ ...faceOf(h.id), note: "They learn to work together" }))}
            />
          )}
          {!self && ask && (
            <TickBox
              checked={overload}
              onChange={setOverload}
              note="They get tired, and the routine work waits."
            >
              Leave the routine work for this
            </TickBox>
          )}
          {self && !step.routes && (
            <TickBox checked={express} onChange={setExpress} note="It saves you 1 DP.">
              Pay {money(EXPRESS_FEE)} for quick paperwork
            </TickBox>
          )}
          {line}
          <Button
            className="retro-button plan-go"
            disabled={
              self
                ? time > left || (!!step.routes && !route)
                : !chosen || !!chosen.problem || (ask && !overload)
            }
            onClick={() =>
              add(
                decision,
                self
                  ? "Planned. It is done when this part of the day ends."
                  : `${firstName(worker)} starts at once. You hear more when this part of the day ends.`,
              )
            }
          >
            {self
              ? `Do it yourself · ${time} DP${express ? ` · ${money(EXPRESS_FEE)}` : ""}`
              : `Send ${firstName(worker)}${partner ? ` and ${firstName(partner)}` : ""}`}
          </Button>
          {self && time > left && (
            <p className="text-sm">
              You have {left} DP left, so you cannot do it now.
              {skilled.length > 0 && !step.routes
                ? ` ${skilled.map((h) => firstName(h.id)).join(" or ")} could do it.`
                : ""}
            </p>
          )}
        </>
      )}
    </>
  );
}

/** The usual business of the place where the player is. */
function Appointment() {
  const g = useGame();
  const left = useDpLeft();
  const [driver, setDriver] = useState(false);
  const { add, line } = useQueue();
  const place = campaign().locations.find((l) => l.id === g.location)!;
  const golf = place.id === "golf";
  const plan = appointment(g, driver);
  const planned = g.pending.some((p) => p.id === plan.id);
  const closed = g.block === 3 && ["ministry", "eu", "un", "golf"].includes(place.id);
  return (
    <>
      <p className="plan-next">
        <strong>{place.work}</strong>
        {golf
          ? "It takes this part of the day and the next one."
          : "You meet people here and make yourself useful."}{" "}
        The visit itself you prepare at the embassy.
      </p>
      {closed ? (
        <Refusal>{place.name} is closed in the evening.</Refusal>
      ) : (
        !planned && (
          <>
            {!golf && (
              <TickBox checked={driver} onChange={setDriver} note="It saves you 1 DP.">
                Pay {money(DRIVER_FEE)} for a driver
              </TickBox>
            )}
            <Button
              className="retro-button plan-go"
              disabled={left < (plan.timeCost ?? 0)}
              onClick={() => add(plan, "Planned. It is done when this part of the day ends.")}
            >
              Keep the appointment · {golf ? "2 DP now and 2 DP after" : `${plan.timeCost} DP`}
              {plan.cashCost ? ` · ${money(plan.cashCost)}` : ""}
            </Button>
          </>
        )
      )}
      {line}
    </>
  );
}
