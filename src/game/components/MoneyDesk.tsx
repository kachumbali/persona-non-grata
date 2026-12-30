import { Banknote } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  availableFunds,
  money,
  reserveRelease,
  startRingFence,
  supplement,
  visitReserves,
} from "../economy";
import { useGame } from "../store";

/** What there is to spend, what is kept for the visit, and how to get more. */
export function MoneyDesk() {
  const g = useGame();
  const { economy } = g;
  const release = reserveRelease();
  return (
    <details className="text-sm" aria-label="Money">
      <summary className="cursor-pointer text-base font-bold">
        Money: {money(availableFunds(economy, g.pending))} free to spend
      </summary>
      <div className="mt-2 grid gap-2">
        <p>
          {money(economy.missionReserve ?? 0)} is kept for the steps of the visit that are still to
          do. Dinners cannot touch it.
        </p>
        <p>
          {money(economy.ringFence)} is kept for the day of the visit:{" "}
          {Object.entries(visitReserves())
            .map(([name, amount]) => `${name} ${money(amount)}`)
            .join(", ")}
          .
        </p>
        {economy.ringFence < startRingFence() && (
          <p className="text-destructive">
            {money(startRingFence() - economy.ringFence)} of that is missing. You will have to pay
            it on Day 15, and HQ will not like it.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="h-auto whitespace-normal"
            disabled={economy.supplementUsed || g.pending.some((p) => p.special === "supplement")}
            onClick={g.requestSupplement}
          >
            <Banknote className="size-4" />
            Ask Capital for {money(supplement().amount)} · 1 DP · HQ −{supplement().goodwillCost}
          </Button>
          <Button
            variant="outline"
            className="h-auto whitespace-normal"
            disabled={economy.ringFence < release.amount}
            onClick={() => {
              if (
                confirm(
                  `Take ${money(release.amount)} from the money for the visit? HQ goodwill −${release.goodwillCost} now. On Day 15 the money will be missing.`,
                )
              )
                g.raidReserve();
            }}
          >
            Take {money(release.amount)} from the visit · HQ −{release.goodwillCost}
          </Button>
        </div>
        <p>
          {economy.supplementDue !== null
            ? "The money from Capital is on its way."
            : economy.supplementUsed
              ? "Capital has already sent extra money. It does that once."
              : "Capital sends extra money once. It arrives two parts of the day later."}
        </p>
      </div>
    </details>
  );
}
