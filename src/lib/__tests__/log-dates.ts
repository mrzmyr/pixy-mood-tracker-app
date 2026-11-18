import dayjs from "dayjs";
import { DATE_FORMAT } from "@/constants/config";
import { getItemDate, getItemTime } from "@/lib/log-dates";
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
    // Moved from Jan 3 to Jan 1 in a version that kept the old `date`.
    const dateTime = "2026-01-01T12:00:00.000Z";
    const item = _generateItem({
      date: "2026-01-03",
      dateTime,
      createdAt: "2026-01-03T12:00:00.000Z",
    });

    expect(getItemDate(item)).toBe(dayjs(dateTime).format(DATE_FORMAT));
  });

  it("falls back to the local day of dateTime without a valid date", () => {
    const dateTime = "2022-06-15T12:00:00.000Z";
    const item = { ..._generateItem({ dateTime }), date: "" };

    expect(getItemDate(item)).toBe(dayjs(dateTime).format(DATE_FORMAT));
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

    const edited = { ...item, date: "2027-02-02" };
    expect(getItemDate(edited)).toBe("2027-02-02");
    expect(getItemDate(item)).toBe(first);
  });
});
