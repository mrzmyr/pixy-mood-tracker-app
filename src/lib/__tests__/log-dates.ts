import dayjs from "dayjs";
import { DATE_FORMAT } from "@/constants/config";
import {
  getItemDate,
  getItemShownTime,
  getItemTime,
  toShownTime,
} from "@/lib/log-dates";
import { _generateItem } from "@/testing/log-item";

describe("logDates", () => {
  it("keeps entries on the day they were logged in another time zone", () => {
    // Logged at 01:00 on Jan 3 in Kiribati (UTC+14). Every zone from UTC-11
    // to UTC+12 puts this instant on Jan 2.
    const item = _generateItem({
      date: "2027-01-03",
      dateTime: "2027-01-02T11:00:00.000Z",
      createdAt: "2027-01-02T11:00:00.000Z",
    });

    expect(getItemDate(item)).toBe("2027-01-03");
  });

  it("uses the local day of dateTime for entries created before date sync", () => {
    // Moved from Jan 2 to Jan 1 in a version that kept the old `date`.
    const dateTime = "2026-01-01T12:00:00";
    const item = _generateItem({
      date: "2026-01-02",
      dateTime,
      createdAt: "2026-01-02T12:00:00.000Z",
    });

    expect(getItemDate(item)).toBe("2026-01-01");
  });

  it("uses the local day of dateTime when a time zone change cannot explain the date", () => {
    // An older version, still in use, moved the entry by a week.
    const item = _generateItem({
      date: "2027-01-10",
      dateTime: "2027-01-03T12:00:00",
      createdAt: "2027-01-10T12:00:00.000Z",
    });

    expect(getItemDate(item)).toBe("2027-01-03");
  });

  it("falls back to the local day of dateTime without a valid date", () => {
    const dateTime = "2027-06-15T12:00:00.000Z";
    const item = { ..._generateItem({ dateTime }), date: "" };

    expect(getItemDate(item)).toBe(dayjs(dateTime).format(DATE_FORMAT));
  });

  it("ignores a date that is not a calendar day", () => {
    const item = {
      ..._generateItem({ dateTime: "2027-03-02T12:00:00" }),
      date: "2027-02-29",
    };

    expect(getItemDate(item)).toBe("2027-03-02");
  });

  it("puts the shown time of an entry on its day", () => {
    const travelled = _generateItem({
      date: "2027-01-03",
      dateTime: "2027-01-02T17:30:00",
      createdAt: "2027-01-02T17:30:00",
    });
    const local = _generateItem({ dateTime: "2027-01-02T17:30:00" });

    expect(getItemShownTime(travelled)).toBe(
      dayjs("2027-01-03T17:30:00").valueOf()
    );
    expect(getItemShownTime(local)).toBe(getItemTime(local));
  });

  it("shows the time of day on the entry's day", () => {
    expect(
      toShownTime("2027-01-03", "2027-01-02T17:30:00").format(
        "YYYY-MM-DDTHH:mm"
      )
    ).toBe("2027-01-03T17:30");
    expect(toShownTime("2027-01-02", "2027-01-02T17:30:00").toISOString()).toBe(
      dayjs("2027-01-02T17:30:00").toISOString()
    );
  });

  it("returns the epoch time of dateTime", () => {
    const dateTime = "2022-03-27T01:59:59.000Z";
    const item = _generateItem({ dateTime });

    expect(getItemTime(item)).toBe(dayjs(dateTime).valueOf());
  });

  it("caches values per entry object", () => {
    const item = _generateItem({
      date: "2027-01-01",
      createdAt: "2027-01-01T12:00:00.000Z",
    });
    const first = getItemDate(item);

    expect(getItemDate(item)).toBe(first);

    const edited = { ...item, dateTime: "2027-02-02T12:00:00" };
    expect(getItemDate(edited)).toBe("2027-02-02");
    expect(getItemDate(item)).toBe(first);
  });
});
