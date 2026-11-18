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

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/u;

/**
 * Calendar day of the entry in `DATE_FORMAT`: its stored `date`, the local
 * day where it was logged. `dateTime` is an absolute instant, so its local day
 * changes with the device time zone and would move entries to other days
 * after travel. Falls back to the local day of `dateTime` when `date` is not
 * a valid day key.
 *
 * Cached per entry: screens scan every entry on each render, and parsing
 * thousands of dates with dayjs blocks the JS thread for hundreds of ms.
 */
export const getItemDate = (item: LogItem): string => {
  let date = localDates.get(item);
  if (date === undefined) {
    date = DATE_KEY.test(item.date) ? item.date : toLogDate(item.dateTime);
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
