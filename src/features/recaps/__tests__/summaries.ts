import type { LogItem } from "@/features/logs";
import { connectedPeople, getPlaceVisits } from "../cards/summaries";
import { addDays } from "../days";
import { makeInput } from "./utils";

const mon = "2026-10-05";

const run = (from: string, count: number, extra: Partial<LogItem> = {}) =>
  Array.from({ length: count }, (_, index) => ({
    date: addDays(from, index),
    ...extra,
  }));

describe("connected people", () => {
  const lena = { id: "lena" };
  const sam = { id: "sam" };
  const items = [
    { date: mon, people: [lena, sam] },
    { date: "2026-10-06", people: [lena] },
  ];

  test("ranks people by connected days", () => {
    expect(connectedPeople(makeInput({ date: mon, items }))).toEqual([
      { personId: "lena", days: 2 },
      { personId: "sam", days: 1 },
    ]);
  });

  test("leaves deleted people out", () => {
    expect(
      connectedPeople(makeInput({ date: mon, items, personIds: ["sam"] }))
    ).toEqual([{ personId: "sam", days: 1 }]);
  });
});

const visits = (input: Parameters<typeof makeInput>[0]) => {
  const result = getPlaceVisits(makeInput(input));
  return result
    ? {
        trips: result.trips.map(({ points: _points, ...trip }) => trip),
        spots: result.spots.map((spot) => ({
          name: spot.name,
          days: spot.dates.length,
        })),
      }
    : null;
};

describe("place visits", () => {
  const month = {
    kind: "month" as const,
    date: "2026-10-01",
    today: "2026-11-02",
    locationEnabled: true,
  };
  const berlin = { latitude: 52.52, longitude: 13.4, name: "Mitte, Berlin" };
  const lisbon = { latitude: 38.72, longitude: -9.14, name: "Baixa, Lisbon" };
  const potsdam = {
    latitude: 52.39,
    longitude: 13.06,
    name: "Babelsberg, Potsdam",
  };
  const home = run("2026-09-01", 20, { location: berlin });

  test("joins days away in one city across gaps up to 2 days", () => {
    expect(
      visits({
        ...month,
        items: [
          ...home,
          { date: "2026-10-03", location: lisbon },
          { date: "2026-10-06", location: lisbon },
          { date: "2026-10-10", location: lisbon },
          { date: "2026-10-20", location: potsdam },
        ],
      })
    ).toEqual({
      trips: [
        { city: "Lisbon", start: "2026-10-03", end: "2026-10-06", days: 2 },
        { city: "Lisbon", start: "2026-10-10", end: "2026-10-10", days: 1 },
        { city: "Potsdam", start: "2026-10-20", end: "2026-10-20", days: 1 },
      ],
      spots: [],
    });
  });

  test("ends a trip on a day checked in at home", () => {
    expect(
      visits({
        ...month,
        items: [
          ...home,
          { date: "2026-10-03", location: lisbon },
          { date: "2026-10-04", location: berlin },
          { date: "2026-10-05", location: lisbon },
        ],
      })
    ).toEqual({
      trips: [
        { city: "Lisbon", start: "2026-10-03", end: "2026-10-03", days: 1 },
        { city: "Lisbon", start: "2026-10-05", end: "2026-10-05", days: 1 },
      ],
      spots: [{ name: "Mitte", days: 1 }],
    });
  });

  test("never counts the far side of the home city as a trip", () => {
    const spandau = {
      latitude: 52.6,
      longitude: 13.2,
      name: "Spandau, Berlin",
    };
    const spread = [
      ...run("2026-09-01", 10, {
        location: {
          latitude: 52.36,
          longitude: 13.5,
          name: "Schönefeld, Berlin",
        },
      }),
      ...run("2026-09-11", 10, { location: spandau }),
    ];

    expect(
      visits({
        ...month,
        items: [...spread, { date: "2026-10-03", location: spandau }],
      })?.trips
    ).toEqual([]);
  });

  test("lists areas of home and nearby towns by days", () => {
    const kreuzberg = {
      latitude: 52.49,
      longitude: 13.42,
      name: "Kreuzberg, Berlin",
    };
    const nearby = {
      latitude: 52.39,
      longitude: 13.1,
      name: "Babelsberg, Potsdam",
    };

    expect(
      visits({
        ...month,
        items: [
          ...home,
          { date: "2026-10-05", location: berlin },
          { date: "2026-10-06", location: kreuzberg },
          { date: "2026-10-07", location: berlin },
          { date: "2026-10-08", location: nearby },
        ],
      })
    ).toEqual({
      trips: [],
      spots: [
        { name: "Mitte", days: 2 },
        { name: "Kreuzberg", days: 1 },
        { name: "Potsdam", days: 1 },
      ],
    });
  });

  test("needs location on", () => {
    expect(
      visits({
        ...month,
        locationEnabled: false,
        items: [...home, { date: "2026-10-03", location: lisbon }],
      })
    ).toBe(null);
  });
});
