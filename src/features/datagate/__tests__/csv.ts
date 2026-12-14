import { _generateItem } from "@/testing/log-item";
import { createCsv } from "../csv";

const HEADER =
  '\uFEFF"ID","Date","Time","Date (ISO)","Created At","Rating","Emotions","Tags","People","Note","Sleep Quality","Menstruation Flow","Location","Latitude","Longitude","Photos"\r\n';

describe("createCsv", () => {
  test("exports every entry field, including archived tag names and Unicode", () => {
    const item = _generateItem({
      id: "entry-1",
      date: "2026-10-03",
      rating: "good",
      emotions: ["happy", "calm"],
      tags: [{ id: "tag-1" }, { id: "missing-tag" }],
      people: [{ id: "person-1" }],
      message: 'Coffee, "friends"\nGrüße 🦄',
      sleep: { quality: "very_good" },
      location: { name: "Berlin", latitude: 52.52, longitude: 13.405 },
      photos: [
        {
          id: "photo-1",
          fileName: "photo-1.jpg",
          width: 100,
          height: 100,
          createdAt: "2026-10-03T00:00:00.000Z",
          source: "day" as const,
        },
      ],
    });
    expect(
      createCsv({
        items: [item],
        tags: [
          {
            id: "tag-1",
            title: 'Walk, "park"',
            color: "lime",
            isArchived: true,
          },
        ],
        people: [
          {
            id: "person-1",
            name: "Alice",
            avatar: null,
            createdAt: "2026-10-03T00:00:00.000Z",
          },
        ],
      })
    ).toBe(
      `${HEADER}"entry-1","10/03/2026","00:00:00","2026-10-03T00:00:00.000Z","2026-10-03T00:00:00.000Z","good","happy; calm","Walk, ""park""; missing-tag","Alice","Coffee, ""friends""\nGrüße 🦄","very_good","","Berlin","52.52","13.405","1"\r\n`
    );
  });

  test("exports an empty dataset as headers only", () => {
    expect(createCsv({ items: [], tags: [], people: [] })).toBe(HEADER);
  });

  test("keeps multiple entries on the same day as separate rows", () => {
    const items = [
      _generateItem({
        id: "first",
        date: "2026-10-03",
        message: "",
        emotions: [],
        tags: [],
      }),
      _generateItem({
        id: "second",
        date: "2026-10-03",
        message: "",
        emotions: [],
        tags: [],
      }),
    ];
    const csv = createCsv({ items, tags: [], people: [] });
    expect(csv.split("\r\n")).toHaveLength(4);
    expect(csv).toContain('"first","10/03/2026"');
    expect(csv).toContain('"second","10/03/2026"');
    expect(csv).toContain('"neutral","","","","","neutral"');
  });

  test.each([
    "=1+1",
    "+1+1",
    "-1+1",
    "@SUM(A1)",
    "  =1+1",
    "\t=1+1",
    "\r=1+1",
    "\n=1+1",
  ])("treats formula-like notes and tag names as text: %p", (value) => {
    const csv = createCsv({
      items: [_generateItem({ message: value, tags: [{ id: "tag-1" }] })],
      tags: [{ id: "tag-1", title: value, color: "lime" }],
      people: [],
    });
    expect(csv).toContain(`"'${value}"`);
  });

  test("exports people names when person references exist", () => {
    const item = _generateItem({
      id: "entry-1",
      date: "2026-10-03",
      people: [
        { id: "person-1" },
        { id: "person-2" },
        { id: "missing-person" },
      ],
    });
    const csv = createCsv({
      items: [item],
      tags: [],
      people: [
        {
          id: "person-1",
          name: "Alice",
          avatar: null,
          createdAt: "2026-10-03T00:00:00.000Z",
        },
        {
          id: "person-2",
          name: 'Bob "Bobby"',
          avatar: null,
          createdAt: "2026-10-03T00:00:00.000Z",
        },
      ],
    });
    expect(csv).toContain('Alice; Bob ""Bobby""; missing-person');
  });

  test("exports location data when location is present", () => {
    const item = _generateItem({
      id: "entry-1",
      date: "2026-10-03",
      location: {
        name: "Central Park",
        latitude: 40.785091,
        longitude: -73.968285,
      },
    });
    const csv = createCsv({
      items: [item],
      tags: [],
      people: [],
    });
    expect(csv).toContain('"Central Park","40.785091","-73.968285"');
  });

  test("exports photo count", () => {
    const item = _generateItem({
      id: "entry-1",
      date: "2026-10-03",
      photos: [
        {
          id: "photo-1",
          fileName: "photo-1.jpg",
          width: 100,
          height: 100,
          createdAt: "2026-10-03T00:00:00.000Z",
          source: "day" as const,
        },
        {
          id: "photo-2",
          fileName: "photo-2.jpg",
          width: 100,
          height: 100,
          createdAt: "2026-10-03T00:00:00.000Z",
          source: "library" as const,
        },
      ],
    });
    const csv = createCsv({
      items: [item],
      tags: [],
      people: [],
    });
    expect(csv).toContain(',"2"\r\n');
  });
});
