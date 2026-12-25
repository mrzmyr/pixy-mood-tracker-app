import dayjs from "dayjs";
import type { ImportData } from "@/features/datagate";
import type { LogItem } from "@/features/logs";

// Newest fixture day; `endsToday` shifts it to today.
const NEWEST_DAY = "2026-09-30";
const DAYS = 200;
/** Days since each period started, newest first. One is not logged. */
const STARTS = [13, 41, 70, 97, 126, 154];
const FORGOTTEN_START = 97;
const FLOWS = ["medium", "heavy", "medium", "light", "light"] as const;

const RATINGS_BEFORE = ["bad", "very_bad", "bad", "neutral"] as const;
const RATINGS = ["good", "very_good", "good", "neutral", "good"] as const;

const getDay = (daysAgo: number) => {
  const isBefore = STARTS.some(
    (start) => daysAgo > start && daysAgo <= start + 7
  );
  const start = STARTS.find(
    (day) => daysAgo <= day && daysAgo > day - FLOWS.length
  );
  return {
    rating: isBefore
      ? RATINGS_BEFORE[daysAgo % RATINGS_BEFORE.length]
      : RATINGS[daysAgo % RATINGS.length],
    emotions: isBefore && daysAgo % 3 !== 0 ? ["tired"] : ["calm"],
    sleep: { quality: isBefore && daysAgo % 2 === 0 ? "bad" : "good" },
    menstruation:
      start === undefined || start === FORGOTTEN_START
        ? undefined
        : { flow: FLOWS[start - daysAgo] },
  } satisfies Partial<LogItem>;
};

/** Mood drops before each of six periods. One of them is not logged. */
export const withPeriods = (data: ImportData): ImportData => ({
  ...data,
  settings: {
    ...data.settings,
    steps: ["rating", "sleep", "menstruation", "emotions", "message"],
  },
  // Every 11th day has no entry.
  items: Array.from({ length: DAYS }, (_, index) => DAYS - 1 - index).flatMap(
    (daysAgo): LogItem[] => {
      if (daysAgo % 11 === 5) {
        return [];
      }
      const dateTime = dayjs(`${NEWEST_DAY}T19:30:00`)
        .subtract(daysAgo, "day")
        .toISOString();
      return [
        {
          ...getDay(daysAgo),
          id: `ce000000-0000-4000-8000-${String(daysAgo).padStart(12, "0")}`,
          date: dayjs(dateTime).format("YYYY-MM-DD"),
          dateTime,
          createdAt: dateTime,
          message: "",
          tags: [],
          people: [],
          photos: [],
        },
      ];
    }
  ),
});
