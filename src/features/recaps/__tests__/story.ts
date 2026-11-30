import type { LogItem } from "@/features/logs";
import type { LogPhoto } from "@/types";
import { addDays } from "../days";
import { buildMonthStory } from "../story/deck";
import type { StorySlide, StorySlideType } from "../story/types";
import { makeInput, makeTags } from "./utils";

const SEP = "2026-09-01";
const TODAY = "2026-10-02";
const tags = makeTags(4);
const [swim, walk, , work] = tags;

const photo = (id: string): LogPhoto => ({
  id: `00000000-0000-4000-8000-${id.padStart(12, "0")}`,
  fileName: `${id}.jpg`,
  width: 100,
  height: 100,
  createdAt: "2026-09-01T10:00:00.000Z",
  source: "library",
});

/** 30 September days, neutral, plus `extra` per day index. */
const month = (
  extra: (index: number, date: string) => Partial<LogItem> = () => ({})
) =>
  Array.from({ length: 30 }, (_, index) => {
    const date = addDays(SEP, index);
    return { date, rating: "good" as const, ...extra(index, date) };
  });

const story = (
  items: Partial<LogItem>[],
  input: Parameters<typeof makeInput>[0] = {}
) =>
  buildMonthStory(
    makeInput({ kind: "month", today: TODAY, date: SEP, items, tags, ...input })
  );

const slide = <T extends StorySlideType>(
  slides: StorySlide[] | null,
  type: T
) =>
  // SAFETY: `find` matched on `type`, so the slide is that member of the union.
  slides?.find((item) => item.type === type) as
    | Extract<StorySlide, { type: T }>
    | undefined;

/** Item `index` of `list`, wrapping around. */
const pick = <T>(list: T[], index: number, fallback: T): T =>
  list[index % list.length] ?? fallback;

/** Entry location named `name`. */
const at = (name: string) => ({
  location: { latitude: 53.5, longitude: 10, name },
});

/** First 3 days at the sea, the rest at home. */
const sea = (index: number) =>
  index < 3 ? at("Strand, Travemünde") : at("Eimsbüttel, Hamburg");

describe("month story", () => {
  test("needs 10 check-in days", () => {
    expect(story(month().slice(0, 9))).toBeNull();
    expect(story(month().slice(0, 10))).not.toBeNull();
  });

  test("opens during the month and for the 3 months after", () => {
    expect(story(month(), { today: "2026-09-30" })).not.toBeNull();
    expect(story(month(), { today: "2026-12-31" })).not.toBeNull();
    expect(story(month(), { today: "2027-01-01" })).toBeNull();
    expect(story(month(), { today: "2026-08-31" })).toBeNull();
  });

  test("starts with the cover and never pads", () => {
    const slides = story(month());
    expect(slides?.map((item) => item.type)).toEqual([
      "cover",
      "best-day",
      "coming-up",
      "share",
    ]);
  });
});

describe("cover", () => {
  test("counts check-in days", () => {
    expect(slide(story(month()), "cover")).toEqual({
      type: "cover",
      checkIns: 30,
      photos: [],
    });
  });

  test("shows the photos of bright days in their pixels", () => {
    const items = month((index) =>
      index < 9 ? { photos: [photo(`${index}`)] } : {}
    );
    expect(slide(story(items), "cover")?.photos).toHaveLength(9);
  });

  test("never uses photos of harder days", () => {
    const items = month((index) =>
      index < 7 ? { rating: "bad", photos: [photo(`${index}`)] } : {}
    );
    expect(slide(story(items), "cover")?.photos).toEqual([]);
  });
});

describe("home and away", () => {
  const HAMBURG = { latitude: 53.55, longitude: 9.99, name: "Altona, Hamburg" };
  const COPENHAGEN = {
    latitude: 55.68,
    longitude: 12.59,
    name: "Indre By, Copenhagen",
  };
  /** Hamburg all month, Copenhagen on day indexes 2 to 4. */
  const trip = () =>
    month((index) =>
      index >= 2 && index <= 4
        ? { location: COPENHAGEN }
        : { location: HAMBURG }
    );

  test("rings the trip days right after the cover", () => {
    const slides = story(trip(), { locationEnabled: true });
    expect(slides?.[1]).toEqual({
      type: "places",
      home: "Hamburg",
      awayDays: 3,
      homeDays: 27,
      trips: [
        {
          city: "Copenhagen",
          start: "2026-09-03",
          end: "2026-09-05",
          dates: ["2026-09-03", "2026-09-04", "2026-09-05"],
        },
      ],
    });
  });

  test("skips without a trip or with location off", () => {
    const home = month(() => ({ location: HAMBURG }));
    expect(slide(story(home, { locationEnabled: true }), "places")).toBe(
      undefined
    );
    expect(slide(story(trip()), "places")).toBe(undefined);
  });
});

/** Swim on 10 bright days, work on 10 harder days, walk every day. */
const moodTags = () =>
  month((index) => {
    if (index < 10) {
      return {
        rating: "very_good",
        tags: [{ id: swim.id }, { id: walk.id }],
      };
    }
    if (index < 20) {
      return { rating: "bad", tags: [{ id: work.id }, { id: walk.id }] };
    }
    return { tags: [{ id: walk.id }] };
  });

describe("best day", () => {
  test("picks the day with the highest mood", () => {
    const items = month((index) =>
      index === 14 ? { rating: "extremely_good" } : {}
    );
    expect(slide(story(items), "best-day")?.date).toBe(addDays(SEP, 14));
  });

  test("breaks a tie with more emotions, then more photos", () => {
    const items = month((index) => {
      if (index === 3) {
        return { rating: "extremely_good", photos: [photo("a"), photo("b")] };
      }
      if (index === 9) {
        return { rating: "extremely_good", emotions: ["calm", "loved"] };
      }
      if (index === 20) {
        return { rating: "extremely_good", photos: [photo("c")] };
      }
      return {};
    });
    expect(slide(story(items), "best-day")?.date).toBe(addDays(SEP, 9));
    expect(
      slide(story(items.filter((_, index) => index !== 9)), "best-day")?.date
    ).toBe(addDays(SEP, 3));
  });

  test("stays out without a day above neutral", () => {
    const items = month(() => ({ rating: "neutral" }));
    expect(slide(story(items), "best-day")).toBeUndefined();
  });
});

describe("tags that felt lighter or heavier", () => {
  test("name tags whose days felt lighter", () => {
    const rows = slide(story(moodTags()), "positive-tags")?.rows;

    expect(rows?.map((row) => row.tagId)).toEqual([swim.id]);
    expect(rows?.[0]?.days).toBe(10);
  });

  test("name tags whose days felt heavier", () => {
    const rows = slide(story(moodTags()), "negative-tags")?.rows;

    expect(rows?.map((row) => row.tagId)).toEqual([work.id]);
    expect(rows?.[0]?.delta).toBeLessThan(0);
  });

  test("follow the cover and best day: lighter first, then heavier", () => {
    const types = (story(moodTags()) ?? []).map((item) => item.type);

    expect(types.slice(0, 4)).toEqual([
      "cover",
      "best-day",
      "positive-tags",
      "negative-tags",
    ]);
  });

  test("stay out when tags are off", () => {
    const slides = story(moodTags(), { steps: ["rating"] });

    expect(slide(slides, "positive-tags")).toBeUndefined();
    expect(slide(slides, "negative-tags")).toBeUndefined();
  });
});

describe("orbit", () => {
  test("needs 3 people with 2+ connected days, most days first", () => {
    const items = month((index) => ({
      people: [
        { id: "ada" },
        ...(index < 5 ? [{ id: "jen" }] : []),
        ...(index < 2 ? [{ id: "kim" }] : []),
        ...(index < 1 ? [{ id: "max" }] : []),
      ],
    }));
    expect(slide(story(items), "orbit")?.people).toEqual([
      { personId: "ada", days: 30 },
      { personId: "jen", days: 5 },
      { personId: "kim", days: 2 },
    ]);
    const fewer = month((index) => ({
      people: index < 1 ? [{ id: "ada" }, { id: "jen" }, { id: "kim" }] : [],
    }));
    expect(slide(story(fewer), "orbit")).toBeUndefined();
  });

  test("counts hard days too: a connection can feel any way", () => {
    const items = month(() => ({
      rating: "very_bad",
      people: [{ id: "ada" }, { id: "jen" }, { id: "kim" }],
    }));
    expect(slide(story(items), "orbit")?.people).toHaveLength(3);
  });

  test("stays out when people are off", () => {
    const items = month(() => ({
      people: [{ id: "ada" }, { id: "jen" }, { id: "kim" }],
    }));
    expect(
      slide(story(items, { steps: ["rating", "tags"] }), "orbit")
    ).toBeUndefined();
  });
});

describe("people quiz", () => {
  const connected = month((index) => ({
    people: [
      { id: "ada" },
      ...(index < 9 ? [{ id: "jen" }] : []),
      ...(index < 5 ? [{ id: "kim" }] : []),
      ...(index < 3 ? [{ id: "max" }] : []),
      ...(index < 2 ? [{ id: "sam" }] : []),
    ],
  }));

  /** Insight of the quiz on `connected` days plus `extra` per day. */
  const insightOf = (
    extra: (index: number) => Partial<LogItem>,
    input: Parameters<typeof makeInput>[0] = {}
  ) =>
    slide(
      story(
        connected.map((item, index) => ({ ...item, ...extra(index) })),
        input
      ),
      "people-quiz"
    )?.insight;

  test("asks for the most connected of the top 4, right before the orbit", () => {
    const slides = story(connected);
    const quiz = slide(slides, "people-quiz");
    expect(quiz?.answer).toBe("ada");
    expect(
      [...(quiz?.people ?? [])]
        .sort((a, b) => b.days - a.days)
        .map((row) => row.days)
    ).toEqual([30, 9, 5, 3]);
    const types = slides?.map((item) => item.type) ?? [];
    expect(types.indexOf("orbit") - types.indexOf("people-quiz")).toBe(1);
  });

  test("keeps the same tile order when the story opens again", () => {
    expect(slide(story(connected), "people-quiz")?.people).toEqual(
      slide(story(connected), "people-quiz")?.people
    );
  });

  test("stays out on a tie for the most days", () => {
    const tie = month(() => ({
      people: [{ id: "ada" }, { id: "jen" }, { id: "kim" }],
    }));
    expect(slide(story(tie), "people-quiz")).toBeUndefined();
    expect(slide(story(tie), "orbit")).toBeDefined();
  });

  describe("insight", () => {
    test("names the tag that came up most on the answer's days", () => {
      expect(
        insightOf((index) => ({
          tags: [
            ...(index % 7 === 0 ? [{ id: swim?.id ?? "" }] : []),
            ...(index < 3 ? [{ id: work?.id ?? "" }] : []),
          ],
        }))
      ).toEqual({ kind: "tag", tagId: swim?.id, days: 5 });
    });

    test("skips a tag on most days of the month", () => {
      expect(insightOf(() => ({ tags: [{ id: walk?.id ?? "" }] }))).toBeNull();
    });

    test("falls back to a city when no tag stands out", () => {
      expect(insightOf(sea, { locationEnabled: true })).toEqual({
        kind: "place",
        city: "Travemünde",
        days: 3,
      });
      expect(insightOf(sea)).toBeNull();
    });
  });
});

describe("new people", () => {
  /** 20 August days with Ada, before the September story. */
  const august = Array.from({ length: 20 }, (_, index) => ({
    date: addDays("2026-08-01", index),
    rating: "good" as const,
    people: [{ id: "ada" }],
  }));

  test("lists people first connected this month, in arrival order", () => {
    const items = month((index) => ({
      people: [
        { id: "ada" },
        ...(index >= 9 ? [{ id: "jen" }] : []),
        ...(index === 3 ? [{ id: "kim" }] : []),
      ],
    }));
    expect(slide(story([...august, ...items]), "new-people")?.people).toEqual([
      { personId: "kim", firstDate: "2026-09-04" },
      { personId: "jen", firstDate: "2026-09-10" },
    ]);
  });

  test("calls nobody new without 15 earlier check-in days", () => {
    const items = month(() => ({ people: [{ id: "jen" }] }));
    expect(
      slide(story([...august.slice(0, 14), ...items]), "new-people")
    ).toBeUndefined();
    expect(
      slide(story([...august.slice(0, 15), ...items]), "new-people")
    ).toBeDefined();
  });

  test("stays out when everyone was there before or people are off", () => {
    const items = month(() => ({ people: [{ id: "ada" }] }));
    expect(slide(story([...august, ...items]), "new-people")).toBeUndefined();
    const withJen = month(() => ({ people: [{ id: "jen" }] }));
    expect(
      slide(
        story([...august, ...withJen], { steps: ["rating", "tags"] }),
        "new-people"
      )
    ).toBeUndefined();
  });

  test("skips deleted people", () => {
    const items = month(() => ({ people: [{ id: "jen" }] }));
    expect(
      slide(story([...august, ...items], { personIds: ["ada"] }), "new-people")
    ).toBeUndefined();
  });
});

describe("coming up", () => {
  test("counts days left in the year", () => {
    const items = month().slice(0, 20);
    expect(slide(story(items), "coming-up")).toStrictEqual({
      type: "coming-up",
      year: 2026,
      left: 90,
    });
  });

  test("stays out once the year is over", () => {
    expect(
      slide(story(month(), { today: "2027-01-02" }), "coming-up")
    ).toBeUndefined();
  });
});

const cardIds = (items: Partial<LogItem>[]) =>
  slide(story(items), "share")?.cards.map((card) => card.id) ?? [];

describe("share card", () => {
  test("shows 3 photos from 3 bright photo days", () => {
    const items = month((index) =>
      index < 3 ? { photos: [photo(`${index}`)] } : {}
    );
    expect(slide(story(items), "share")?.photos).toHaveLength(3);
  });

  test("shows photos from 1 or 2 bright photo days too", () => {
    const items = month((index) =>
      index < 2 ? { photos: [photo(`${index}`)] } : {}
    );
    expect(slide(story(items), "share")?.photos).toHaveLength(2);
  });

  test("shows only the grid without bright photo days", () => {
    expect(slide(story(month()), "share")?.photos).toEqual([]);
  });

  test("starts with the pixel card and skips cards without data", () => {
    const ids = cardIds(month());
    expect(ids[0]).toBe("pixels");
    expect(ids).not.toContain("photo-hero");
    expect(ids).not.toContain("top-tags");
    expect(ids).not.toContain("connected-with");
    expect(ids).not.toContain("nights");
  });

  test("adds photo, tag, emotion, and people cards once the month has them", () => {
    const ids = cardIds(
      month((index) => ({
        photos: [photo(`${index}`)],
        tags: [{ id: pick(tags, index, swim).id }],
        emotions: [pick(["joy", "calm", "gratitude"], index, "joy")],
        people: [{ id: `person-${index % 3}` }],
      }))
    );
    expect(ids).toEqual(
      expect.arrayContaining([
        "photo-hero",
        "photo-mosaic",
        "top-tags",
        "top-emotions",
        "connected-with",
        "people-count",
      ])
    );
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("never shows a photo of a harder day", () => {
    const items = month((index) => ({
      rating: index < 5 ? "very_bad" : "good",
      photos: [photo(`${index}`)],
    }));
    const hard = new Set(items.slice(0, 5).map((item) => item.date));
    const shown = slide(story(items), "share")?.cards.flatMap((card) =>
      card.id === "photo-hero" ? [card.data.photo.date] : []
    );
    expect(shown).toHaveLength(1);
    expect(shown?.some((date) => hard.has(date))).toBe(false);
  });
});
