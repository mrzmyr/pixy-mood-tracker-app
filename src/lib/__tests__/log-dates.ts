import dayjs from "dayjs";
import { DATE_FORMAT } from "@/constants/config";
import { getItemDate, getItemTime } from "@/lib/log-dates";
import { _generateItem } from "@/testing/log-item";

describe("logDates", () => {
  it("keeps entries on the day they were logged in another time zone", () => {
    // Logged at 01:00 on Jan 3 in Kiribati (UTC+14). Every zone from UTC-11
    // to UTC+12 puts this instant on Jan 2.
    const item = _generateItem({
      date: "2022-01-03",
      dateTime: "2022-01-02T11:00:00.000Z",
    });

    expect(getItemDate(item)).toBe("2022-01-03");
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
    const item = _generateItem({ date: "2022-01-01" });
    const first = getItemDate(item);

    expect(getItemDate(item)).toBe(first);

    const edited = { ...item, date: "2022-02-02" };
    expect(getItemDate(edited)).toBe("2022-02-02");
    expect(getItemDate(item)).toBe(first);
  });
});
