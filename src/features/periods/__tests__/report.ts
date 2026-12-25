import dayjs from "dayjs";
import type { LogItem } from "@/features/logs";
import { _generateItem } from "@/testing/log-item";
import {
  FIRST_DAY_INDEX,
  getBleedingDays,
  getPeriodReport,
  toCorrections,
  toggleDay,
} from "../report";

const addDays = (date: string, days: number) =>
  dayjs(date).add(days, "day").format("YYYY-MM-DD");

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index);

/** Entries from 7 days before to 9 days after each start. */
const logAround = (
  starts: string[],
  getEntry: (offset: number) => Partial<LogItem> | null
) =>
  starts.flatMap((start) =>
    range(-7, 9).flatMap((offset) => {
      const entry = getEntry(offset);
      return entry
        ? [_generateItem({ date: addDays(start, offset), ...entry })]
        : [];
    })
  );

const periodDaysFor = (starts: string[]) =>
  Object.fromEntries(
    starts.flatMap((start) =>
      range(0, 4).map((offset) => [addDays(start, offset), true])
    )
  );

const report = (
  starts: string[],
  getEntry: (offset: number) => Partial<LogItem> | null,
  options: Partial<Parameters<typeof getPeriodReport>[0]> = {}
) =>
  getPeriodReport({
    items: logAround(starts, getEntry),
    periodDays: periodDaysFor(starts),
    birthControl: "no",
    isMissedDismissed: () => false,
    ...options,
  });

const STARTS = ["2026-08-03", "2026-08-31", "2026-09-28"];

const moodDrop = (offset: number) => ({
  rating: offset < 0 ? ("bad" as const) : ("good" as const),
});

describe("getPeriodReport()", () => {
  test("names a drop before the period", () => {
    const result = report(STARTS, moodDrop);

    expect(result).toMatchObject({ kind: "low", hits: 3, usableCount: 3 });
    expect(result.moods[FIRST_DAY_INDEX - 1]).toBe(2);
    expect(result.moods[FIRST_DAY_INDEX]).toBe(4);
    expect(result.length).toBe(5);
  });

  test("names a lift before the period", () => {
    expect(
      report(STARTS, (offset) => ({ rating: offset < 0 ? "good" : "bad" })).kind
    ).toBe("high");
  });

  test("says so when mood stays the same", () => {
    expect(report(STARTS, () => ({ rating: "good" })).kind).toBe("same");
  });

  test("tells a mood that is low all month from a drop before the period", () => {
    expect(
      report(STARTS, (offset) => ({ rating: offset < 0 ? "very_bad" : "bad" }))
        .kind
    ).toBe("low_always");
  });

  test("does not call one bad cycle out of three a pattern", () => {
    const items = [
      ...logAround(STARTS.slice(0, 1), moodDrop),
      ...logAround(STARTS.slice(1), () => ({ rating: "good" })),
    ];

    expect(report(STARTS, () => null, { items }).kind).toBe("same");
  });

  test("needs 3 days with a mood in each week", () => {
    const sparse = report(STARTS, (offset) =>
      offset === -1 || offset === -2 || offset > 2 ? moodDrop(offset) : null
    );

    expect(sparse).toMatchObject({ kind: "few", usableCount: 0 });
  });

  test("asks for more periods before it compares", () => {
    expect(report([], moodDrop).kind).toBe("empty");
    expect(report(STARTS.slice(0, 1), moodDrop).kind).toBe("one");
  });

  test("shows nothing to people who do not bleed", () => {
    expect(report(STARTS, moodDrop, { birthControl: "no_bleeding" }).kind).toBe(
      "hidden"
    );
  });

  test("lists periods newest first with the days to the next one", () => {
    expect(
      report(STARTS, moodDrop).periods.map(({ start, cycleLength }) => [
        start,
        cycleLength,
      ])
    ).toEqual([
      ["2026-09-28", null],
      ["2026-08-31", 28],
      ["2026-08-03", 28],
    ]);
  });

  test("reads tiredness and poor sleep from the check-in", () => {
    const { symptoms } = report(STARTS, (offset) => ({
      ...moodDrop(offset),
      emotions: offset < 0 ? ["tired"] : [],
      sleep: { quality: "bad" },
    }));

    expect(
      symptoms.map(({ symptom, isBefore }) => [symptom, isBefore])
    ).toEqual(
      expect.arrayContaining([
        ["tired", true],
        ["poor_sleep", false],
      ])
    );
  });

  test("does not read skipped sleep as good or poor sleep", () => {
    const { symptoms } = report(STARTS, (offset) => ({
      ...moodDrop(offset),
      sleep: offset % 2 === 0 ? { quality: "very_bad" } : undefined,
    }));

    expect(symptoms[0].symptom).toBe("poor_sleep");
    expect(Math.max(...symptoms[0].shares)).toBe(1);
  });

  describe("forgotten period", () => {
    const withGap = [
      "2026-04-06",
      "2026-05-04",
      "2026-06-01",
      "2026-07-27",
      "2026-08-24",
    ];

    test("asks for the month in the middle of a long cycle", () => {
      expect(report(withGap, moodDrop).missed).toEqual({
        start: "2026-06-01",
        month: "2026-06",
      });
    });

    test("does not ask again after No", () => {
      expect(
        report(withGap, moodDrop, {
          isMissedDismissed: (start) => start === "2026-06-01",
        }).missed
      ).toBeNull();
    });

    test("does not ask with regular cycles", () => {
      expect(report(["2026-07-06", ...STARTS], moodDrop).missed).toBeNull();
    });
  });
});

describe("getBleedingDays()", () => {
  const items = [
    _generateItem({ date: "2026-09-01", menstruation: { flow: "spotting" } }),
    _generateItem({ date: "2026-09-02", menstruation: { flow: "medium" } }),
    _generateItem({ date: "2026-09-03", menstruation: { flow: "none" } }),
  ];

  test("reads check-ins without spotting", () => {
    expect([...getBleedingDays(items, {})]).toEqual(["2026-09-02"]);
  });

  test("follows the corrections from the calendar", () => {
    const selected = new Set(["2026-09-03", "2026-09-04"]);
    const corrections = toCorrections(items, selected);

    expect(corrections).toEqual({
      "2026-09-02": false,
      "2026-09-03": true,
      "2026-09-04": true,
    });
    expect(getBleedingDays(items, corrections)).toEqual(selected);
  });
});

describe("toggleDay()", () => {
  test("starts a period of 5 days", () => {
    expect([...toggleDay(new Set(), "2026-09-01", "2026-12-25")]).toEqual([
      "2026-09-01",
      "2026-09-02",
      "2026-09-03",
      "2026-09-04",
      "2026-09-05",
    ]);
  });

  test("never fills in days after today", () => {
    expect([...toggleDay(new Set(), "2026-12-24", "2026-12-25")]).toEqual([
      "2026-12-24",
      "2026-12-25",
    ]);
  });

  test("extends a period by the tapped day and removes a selected day", () => {
    const extended = toggleDay(
      new Set(["2026-09-01"]),
      "2026-09-02",
      "2026-12-25"
    );

    expect([...extended]).toEqual(["2026-09-01", "2026-09-02"]);
    expect([...toggleDay(extended, "2026-09-01", "2026-12-25")]).toEqual([
      "2026-09-02",
    ]);
  });
});
