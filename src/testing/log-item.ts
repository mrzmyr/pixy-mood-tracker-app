import { uniqueId } from "lodash";
import type { LogItem } from "@/features/logs";
import { toLogDate } from "@/lib/log-dates";

/**
 * Build a complete {@link LogItem} for tests from a partial override.
 *
 * When only `date` is given, `dateTime` and `createdAt` derive from it so
 * the item lands on that day. Without `date`, it is the local day of
 * `dateTime`. The `id` is unique per test process only.
 */
export const _generateItem = (item: Partial<LogItem>): LogItem => {
  const dateTime =
    item.dateTime ??
    (item.date ? new Date(item.date) : new Date()).toISOString();

  return {
    id: uniqueId(),
    rating: "neutral",
    message: "🥹",
    sleep: {
      quality: "neutral",
    },
    tags: [],
    people: [],
    emotions: [],
    photos: [],
    ...item,
    date: item.date ?? toLogDate(dateTime),
    dateTime,
    createdAt:
      item.createdAt ??
      (item.date ? new Date(item.date) : new Date()).toISOString(),
  };
};
