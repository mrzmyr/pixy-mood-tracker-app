import dayjs from "dayjs";
import { DATE_FORMAT } from "@/constants/config";
// oxlint-disable-next-line eslint/no-restricted-imports -- Persisted feature types stay in their modules until storage refactor.
import type { LogItem } from "@/features/logs";

// Log updates replace entry objects instead of mutating them, so values
// cached per entry object never go stale.
const localDates = new WeakMap<LogItem, string>();
const times = new WeakMap<LogItem, number>();
const shownTimes = new WeakMap<LogItem, number>();

/** Local calendar day of an ISO `dateTime` in `DATE_FORMAT`. */
export const toLogDate = (dateTime: string): string =>
  dayjs(dateTime).format(DATE_FORMAT);

/**
 * UTC offset in minutes of the current time zone at `dateTime`. `undefined`
 * when `dateTime` is no date: `NaN` would be stored as `null`.
 */
export const toUtcOffset = (dateTime: string): number | undefined => {
  const utcOffset = dayjs(dateTime).utcOffset();
  return Number.isFinite(utcOffset) ? utcOffset : undefined;
};

/**
 * Entry time as shown: the wall-clock time where the entry was logged, read
 * as a time in the current time zone.
 *
 * `dateTime` is an absolute instant. Its local day and time change with the
 * device time zone and would move entries after travel. `utcOffset` holds
 * the zone of logging and undoes that. Entries without it, logged before it
 * existed, show the local time of `dateTime`.
 */
export const toShownTime = ({
  dateTime,
  utcOffset,
}: Pick<LogItem, "dateTime" | "utcOffset">): dayjs.Dayjs => {
  const time = dayjs(dateTime);
  // Stored data is unvalidated JSON: the offset can be missing or `null`.
  const shift = (utcOffset ?? Number.NaN) - time.utcOffset();
  if (!Number.isFinite(shift) || shift === 0) {
    return time;
  }
  // Wall-clock fields of the logging zone, rebuilt as a local time. Adding
  // `shift` to the instant fails when a clock change here lies in between.
  const wall = new Date(time.valueOf() + (utcOffset ?? 0) * 60_000);
  return dayjs(
    new Date(
      wall.getUTCFullYear(),
      wall.getUTCMonth(),
      wall.getUTCDate(),
      wall.getUTCHours(),
      wall.getUTCMinutes(),
      wall.getUTCSeconds(),
      wall.getUTCMilliseconds()
    )
  );
};

/**
 * Calendar day of the entry in `DATE_FORMAT`: the day of {@link toShownTime}.
 *
 * Cached per entry: screens scan every entry on each render, and parsing
 * thousands of dates with dayjs blocks the JS thread for hundreds of ms.
 */
export const getItemDate = (item: LogItem): string => {
  let date = localDates.get(item);
  if (date === undefined) {
    const time = toShownTime(item);
    date = time.format(DATE_FORMAT);
    localDates.set(item, date);
    shownTimes.set(item, time.valueOf());
  }
  return date;
};

/** The entry's `dateTime` in epoch milliseconds, cached per entry. */
export const getItemTime = (item: LogItem): number => {
  let time = times.get(item);
  if (time === undefined) {
    time = dayjs(item.dateTime).valueOf();
    times.set(item, time);
  }
  return time;
};

/**
 * {@link toShownTime} of the entry in epoch milliseconds, cached per entry.
 * Always on the day of {@link getItemDate}: use it to order entries and to
 * compare them with day bounds.
 */
export const getItemShownTime = (item: LogItem): number => {
  getItemDate(item);
  // SAFETY: getItemDate fills both caches.
  return shownTimes.get(item) as number;
};
