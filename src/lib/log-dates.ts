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

/** `value` is a valid calendar day key in `DATE_FORMAT` (`YYYY-MM-DD`). */
export const isDateKey = (value: unknown): value is string =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/u.test(value) &&
  dayjs(value).isValid();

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
 * time zone and would move entries to other days after travel. Entries
 * created before {@link DATE_SYNCED_SINCE}, or without a valid `date`, use
 * the local day of `dateTime`.
 *
 * Cached per entry: screens scan every entry on each render, and parsing
 * thousands of dates with dayjs blocks the JS thread for hundreds of ms.
 */
export const getItemDate = (item: LogItem): string => {
  let date = localDates.get(item);
  if (date === undefined) {
    const isDateSynced =
      Date.parse(item.createdAt) >= DATE_SYNCED_SINCE && isDateKey(item.date);
    date = isDateSynced ? item.date : toLogDate(item.dateTime);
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
