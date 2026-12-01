import dayjs from "dayjs";
import { getDayRating } from "../days";
import { fits } from "../day-index";
import { THRESHOLDS } from "../thresholds";
import type { DateKey, RecapDay, RecapInput, SummaryCard } from "../types";

/** The year as pixels, from 30 check-in days on. */
export const yearPixels = (input: RecapInput): SummaryCard[] =>
  fits(input, "year-pixels") &&
  input.days.length >= THRESHOLDS.yearPixelsMinDays
    ? [{ type: "year-pixels", days: input.days.length }]
    : [];

/**
 * Best and hardest month of the year by mean day mood. Months need 7
 * check-in days to rank; a single ranked month has no hardest month.
 */
export const bestMonth = (input: RecapInput): SummaryCard[] => {
  if (!fits(input, "best-month")) {
    return [];
  }
  const byMonth = new Map<DateKey, RecapDay[]>();
  for (const day of input.days) {
    const month = dayjs(day.date).startOf("month").format("YYYY-MM-DD");
    byMonth.set(month, [...(byMonth.get(month) ?? []), day]);
  }
  const ranked = [...byMonth.entries()]
    .flatMap(([month, days]) =>
      days.length >= THRESHOLDS.bestMonthMinDays
        ? [
            {
              month,
              mean:
                days.reduce((sum, day) => sum + getDayRating(day), 0) /
                days.length,
            },
          ]
        : []
    )
    .sort((a, b) => b.mean - a.mean || a.month.localeCompare(b.month));
  const [best] = ranked;
  if (!best) {
    return [];
  }
  const hardest = ranked.length > 1 ? ranked.at(-1) : undefined;
  return [
    {
      type: "best-month",
      best: best.month,
      hardest: hardest ? hardest.month : null,
    },
  ];
};
