import dayjs from "dayjs";
import { DATE_FORMAT } from "@/constants/config";
import {
  getItemDate,
  getItemShownTime,
  getItemTime,
  toShownTime,
  toUtcOffset,
} from "@/lib/log-dates";
import { _generateItem } from "@/testing/log-item";

describe("logDates", () => {
  // Logged at 01:00 on Jan 3 in Kiribati (UTC+14).
  const travelled = _generateItem({
    dateTime: "2027-01-02T11:00:00.000Z",
    utcOffset: 14 * 60,
  });

  it("keeps an entry on the day and time it was logged in another time zone", () => {
    expect(getItemDate(travelled)).toBe("2027-01-03");
    expect(dayjs(getItemShownTime(travelled)).format("YYYY-MM-DDTHH:mm")).toBe(
      "2027-01-03T01:00"
    );
  });

  it("keeps the logged day when a clock change here lies in between", () => {
    // 00:30 on Sep 7 in Puerto Rico. Santiago skips that hour.
    const item = _generateItem({
      dateTime: "2025-09-07T04:30:00.000Z",
      utcOffset: -4 * 60,
    });

    expect(getItemDate(item)).toBe("2025-09-07");
  });

  it("keeps the logged day when the shown time moves past midnight", () => {
    // 23:30 on Mar 29 in UTC. Nuuk skips 23:00 to 00:00 that night.
    const item = _generateItem({
      dateTime: "2025-03-29T23:30:00.000Z",
      utcOffset: 0,
    });

    expect(getItemDate(item)).toBe("2025-03-29");
  });

  it("shows the local day and time of dateTime without a stored offset", () => {
    const dateTime = "2027-01-02T11:00:00.000Z";
    // A stored `date` alone moves nothing: older versions left it stale.
    const item = _generateItem({ date: "2027-01-03", dateTime });

    expect(getItemDate(item)).toBe(dayjs(dateTime).format(DATE_FORMAT));
    expect(getItemShownTime(item)).toBe(getItemTime(item));
  });

  it("ignores an offset that is no real offset", () => {
    const dateTime = "2027-01-02T11:00:00.000Z";
    const item = _generateItem({ dateTime, utcOffset: 1e15 });

    expect(getItemDate(item)).toBe(dayjs(dateTime).format(DATE_FORMAT));
    expect(getItemShownTime(item)).toBe(getItemTime(item));
  });

  it("keeps the instant of an entry logged in the current time zone", () => {
    const dateTime = "2027-06-15T12:00:00.000Z";

    expect(
      toShownTime({ dateTime, utcOffset: toUtcOffset(dateTime) }).toISOString()
    ).toBe(dateTime);
  });

  it("returns the epoch time of dateTime", () => {
    const dateTime = "2022-03-27T01:59:59.000Z";
    const item = _generateItem({ dateTime });

    expect(getItemTime(item)).toBe(dayjs(dateTime).valueOf());
  });

  it("caches values per entry object", () => {
    const first = getItemDate(travelled);

    expect(getItemDate(travelled)).toBe(first);

    const edited = { ...travelled, dateTime: "2027-02-02T11:00:00.000Z" };
    expect(getItemDate(edited)).toBe("2027-02-03");
    expect(getItemDate(travelled)).toBe(first);
  });
});
