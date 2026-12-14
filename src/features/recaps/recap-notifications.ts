import dayjs from "dayjs";
import { DATE_FORMAT } from "@/constants/config";
import { parseReminderTime } from "@/features/notifications";
import { getPeriod, shiftPeriod } from "./period";
import type { DateKey } from "./types";

/**
 * Period kind in recap notification data. Only years get scheduled; month
 * notifications delivered by older app versions can still be tapped.
 */
export type RecapNotificationKind = "month" | "year";

/** One upcoming recap notification. */
export interface RecapNotification {
  kind: "year";
  /** Last day of the period, `YYYY-MM-DD`. */
  periodEnd: DateKey;
  /** Last day of the period at the reminder time, local. */
  at: Date;
}

interface Time {
  hour: number;
  minute: number;
}

const atTime = (date: DateKey, { hour, minute }: Time): Date =>
  dayjs(date).hour(hour).minute(minute).second(0).millisecond(0).toDate();

/**
 * Upcoming recap notifications: the last day of the next `years` years, at
 * `reminderTime` (`HH:mm`, local).
 *
 * - Includes the current year while its time is after `now`
 * - Defaults stay within `RECAP_NOTIFICATION_SLOTS`, so reminders plus
 *   recaps fit the 64 notifications iOS keeps; the app reschedules on each
 *   new day
 * - None for a `reminderTime` that is not `HH:mm`
 * - Sorted by time
 */
export const getRecapNotifications = ({
  now,
  reminderTime,
  years = 1,
}: {
  now: Date;
  reminderTime: string;
  years?: number;
}): RecapNotification[] => {
  const time = parseReminderTime(reminderTime);
  // Settings store `HH:mm`. A bad stored time schedules nothing; no error
  // report, since every sync would send the same one again.
  if (Number.isNaN(time.hour) || Number.isNaN(time.minute)) {
    return [];
  }
  const notifications: RecapNotification[] = [];
  let period = getPeriod("year", dayjs(now).format(DATE_FORMAT));
  // At most one year ends before `now`; the cap only guards against a bad
  // date so the loop can never spin.
  for (
    let step = 0;
    notifications.length < years && step < years * 4;
    step += 1
  ) {
    const at = atTime(period.end, time);
    if (at > now) {
      notifications.push({ kind: "year", periodEnd: period.end, at });
    }
    period = shiftPeriod(period, 1);
  }
  return notifications;
};
