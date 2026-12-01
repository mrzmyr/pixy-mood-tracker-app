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

type Timed = Pick<LogItem, "dateTime" | "utcOffset">;

/**
 * Wall-clock time where the entry was logged, held in the UTC fields of a
 * `Date`. `undefined` when it equals the local time of `dateTime`: the
 * entry has no `utcOffset`, or was logged in the current time zone.
 */
const toWallClock = ({ dateTime, utcOffset }: Timed): Date | undefined => {
  const time = dayjs(dateTime);
  // Stored data is unvalidated JSON: the offset can be missing, `null`, or
  // no real offset, which would give an invalid date.
  const shift = (utcOffset ?? Number.NaN) - time.utcOffset();
  return Number.isFinite(shift) && shift !== 0 && Math.abs(shift) < 2 * 1440
    ? new Date(time.valueOf() + (utcOffset ?? 0) * 60_000)
    : undefined;
};

/**
 * Entry time as shown: the wall-clock time where the entry was logged, read
 * as a time in the current time zone.
 *
 * `dateTime` is an absolute instant. Its local day and time change with the
 * device time zone and would move entries after travel. `utcOffset` holds
 * the zone of logging and undoes that. Entries without it, logged before it
 * existed, show the local time of `dateTime`.
 *
 * A wall-clock time that a clock change skips here moves forward, also past
 * midnight. Read the day with {@link toShownDate}.
 */
export const toShownTime = (item: Timed): dayjs.Dayjs => {
  const wall = toWallClock(item);
  return wall === undefined
    ? dayjs(item.dateTime)
    : dayjs(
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

/** Calendar day of {@link toShownTime} in `DATE_FORMAT`. */
export const toShownDate = (item: Timed): string =>
  toWallClock(item)?.toISOString().slice(0, 10) ?? toLogDate(item.dateTime);

/**
 * Calendar day of the entry in `DATE_FORMAT`: {@link toShownDate}.
 *
 * Cached per entry: screens scan every entry on each render, and parsing
 * thousands of dates with dayjs blocks the JS thread for hundreds of ms.
 */
export const getItemDate = (item: LogItem): string => {
  let date = localDates.get(item);
  if (date === undefined) {
    date = toShownDate(item);
    localDates.set(item, date);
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
 * Use it to order entries and to compare them with day bounds.
 */
export const getItemShownTime = (item: LogItem): number => {
  let time = shownTimes.get(item);
  if (time === undefined) {
    time = toShownTime(item).valueOf();
    shownTimes.set(item, time);
  }
  return time;
};
