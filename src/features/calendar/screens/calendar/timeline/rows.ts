import type { LogItem } from "@/features/logs";
import { getItemDate, getItemTime } from "@/lib/log-dates";

/** One timeline list row: a month title or an entry card. */
export type TimelineRow =
  | { type: "month"; key: string; month: string }
  | { type: "entry"; key: string; item: LogItem };

/**
 * Timeline rows, newest entry first. A month row (`YYYY-MM`) comes before
 * the first entry of each month.
 */
export const getTimelineRows = (items: LogItem[]): TimelineRow[] => {
  // Day first: an entry logged in another time zone can hold a `dateTime`
  // outside its day, and month rows need each month in one run.
  const sorted = [...items].sort(
    (a, b) =>
      getItemDate(b).localeCompare(getItemDate(a)) ||
      getItemTime(b) - getItemTime(a)
  );
  const rows: TimelineRow[] = [];
  let month: string | null = null;

  for (const item of sorted) {
    const itemMonth = getItemDate(item).slice(0, 7);
    if (itemMonth !== month) {
      month = itemMonth;
      rows.push({ type: "month", key: `month-${itemMonth}`, month: itemMonth });
    }
    rows.push({ type: "entry", key: item.id, item });
  }

  return rows;
};
