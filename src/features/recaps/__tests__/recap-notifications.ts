import { getRecapNotifications } from "../recap-notifications";

const ends = (notifications: ReturnType<typeof getRecapNotifications>) =>
  notifications.map((notification) => notification.periodEnd);

describe("getRecapNotifications", () => {
  // Wednesday 2026-10-07, 12:00 local.
  const now = new Date(2026, 9, 7, 12, 0);

  test("ends years on December 31", () => {
    const notifications = getRecapNotifications({
      now,
      reminderTime: "20:00",
      years: 2,
    });

    expect(ends(notifications)).toEqual(["2026-12-31", "2027-12-31"]);
  });

  test("sends at the reminder time", () => {
    const notifications = getRecapNotifications({
      now,
      reminderTime: "08:30",
    });

    expect(notifications).toEqual([
      {
        kind: "year",
        periodEnd: "2026-12-31",
        at: new Date(2026, 11, 31, 8, 30),
      },
    ]);
  });

  test("includes today's year end while its time is still ahead", () => {
    const notifications = getRecapNotifications({
      now: new Date(2026, 11, 31, 19, 59),
      reminderTime: "20:00",
    });

    expect(ends(notifications)).toEqual(["2026-12-31"]);
  });

  test("skips today's year end once its time passed", () => {
    const notifications = getRecapNotifications({
      now: new Date(2026, 11, 31, 20, 0),
      reminderTime: "20:00",
    });

    expect(ends(notifications)).toEqual(["2027-12-31"]);
  });

  test("schedules nothing for a reminder time that is not HH:mm", () => {
    expect(
      getRecapNotifications({
        now,
        reminderTime: "evening",
      })
    ).toEqual([]);
  });
});
