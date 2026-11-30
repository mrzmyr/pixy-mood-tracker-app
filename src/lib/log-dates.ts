import dayjs from "dayjs";
import { DATE_FORMAT } from "@/constants/config";
// oxlint-disable-next-line eslint/no-restricted-imports -- Persisted feature types stay in their modules until storage refactor.
import type { LogItem } from "@/features/logs";

// Log updates replace entry objects instead of mutating them, so values
// cached per entry object never go stale.
const localDates = new WeakMap<LogItem, string>();
const times = new WeakMap<LogItem, number>();

/** Local calendar day of an ISO `dateTime` in `DATE_FORMAT`. */
export const toLogDate = (dateTime: string): string =>
  dayjs(dateTime).format(DATE_FORMAT);

/**
 * Release (v1.92.0) from which a time change also updates `date`. Before it,
 * moving an entry to another day kept the old `date`, so older entries can
 * hold a stale one.
 */
const DATE_SYNCED_SINCE = Date.parse("2026-10-06T00:00:00.000Z");

/**
 * Calendar day of the entry in `DATE_FORMAT`.
 *
 * It is the stored `date`, the local day where the entry was logged.
 * `dateTime` is an absolute instant: its local day changes with the device
 * time zone and would move entries to other days after travel.
 *
 * A `date` that differs from the local day of `dateTime` counts only when a
 * time zone change can explain it: the entry is from
 * {@link DATE_SYNCED_SINCE} or later and the days are neighbors. Otherwise
 * the `date` is stale or invalid, and the local day of `dateTime` applies.
 *
 * Cached per entry: screens scan every entry on each render, and parsing
 * thousands of dates with dayjs blocks the JS thread for hundreds of ms.
 */
export const getItemDate = (item: LogItem): string => {
  let date = localDates.get(item);
  if (date === undefined) {
    date = toLogDate(item.dateTime);
    if (
      item.date !== date &&
      Date.parse(item.createdAt) >= DATE_SYNCED_SINCE &&
      Math.abs(dayjs(item.date).diff(date, "day")) === 1
    ) {
      ({ date } = item);
    }
    localDates.set(item, date);
  }
  return date;
};

/**
 * Entry time as shown: the time of day of `dateTime` in the current time
 * zone, on the entry's day `date` (`DATE_FORMAT`). Equal to `dateTime`
 * unless the entry was logged in another time zone.
 */
export const toShownTime = (date: string, dateTime: string): dayjs.Dayjs => {
  const time = dayjs(dateTime);
  return time.add(dayjs(date).diff(time.startOf("day"), "day"), "day");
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
