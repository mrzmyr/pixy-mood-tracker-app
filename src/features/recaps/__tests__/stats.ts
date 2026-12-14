import type { LogItem } from "@/features/logs";
import { buildCards } from "../build-cards";
import { addDays } from "../days";
import type { PeriodKind, RecapCard } from "../types";
import { makeInput } from "./utils";

const run = (from: string, count: number, extra: Partial<LogItem> = {}) =>
  Array.from({ length: count }, (_, index) => ({
    date: addDays(from, index),
    ...extra,
  }));

const cardsOf = <T extends RecapCard["type"]>(
  type: T,
  input: Parameters<typeof makeInput>[0] & { kind?: PeriodKind }
) =>
  buildCards(makeInput({ today: "2026-12-31", ...input })).filter(
    (card): card is Extract<RecapCard, { type: T }> => card.type === type
  );

describe("year", () => {
  const year = "2026-01-01";

  test("year in pixels from 30 check-in days", () => {
    expect(
      cardsOf("year-pixels", { kind: "year", date: year, items: run(year, 30) })
    ).toEqual([{ type: "year-pixels", days: 30 }]);
    expect(
      cardsOf("year-pixels", { kind: "year", date: year, items: run(year, 29) })
    ).toEqual([]);
  });

  test("best and hardest month by mean mood, 7+ days each", () => {
    const items = [
      ...run("2026-02-01", 10, { rating: "bad" }),
      ...run("2026-06-01", 10, { rating: "very_good" }),
      ...run("2026-08-01", 10, { rating: "good" }),
      // Too few days to rank, however good.
      ...run("2026-09-01", 3, { rating: "extremely_good" }),
    ];
    expect(cardsOf("best-month", { kind: "year", date: year, items })).toEqual([
      { type: "best-month", best: "2026-06-01", hardest: "2026-02-01" },
    ]);
  });

  test("one ranked month has no hardest month", () => {
    expect(
      cardsOf("best-month", {
        kind: "year",
        date: year,
        items: run("2026-06-01", 7),
      })
    ).toEqual([{ type: "best-month", best: "2026-06-01", hardest: null }]);
  });
});
