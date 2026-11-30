import dayjs from "dayjs";
import { RATING_KEYS, RATING_MAPPING } from "@/constants/ratings";
import type { LogItem } from "@/features/logs";
import { getActiveTags } from "../../cards/nudges";
import { connectedPeople, getPlaceVisits } from "../../cards/summaries";
import { daysBetween, getDayRating, getDaySleep } from "../../days";
import type { DateKey, RecapDay, RecapInput } from "../../types";
import type {
  BestDaySlide,
  ComingUpSlide,
  NewPeopleSlide,
  PositiveTagsSlide,
  StoryPhoto,
} from "../types";

/** Mood key of a mean rating, 0 (worst) to 6 (best), rounded. */
export type RatingKey = LogItem["rating"];

/** Part of the day most check-ins happened in. */
export type DaySlot = "morning" | "afternoon" | "evening" | "night";

/** Id and count, for tags, emotions, and people. */
export interface Counted {
  id: string;
  days: number;
}

/**
 * Data of every share card, by card id. A builder returns `null` when the
 * period lacks the data, so the carousel never shows an empty card.
 */
export interface ShareCardData {
  pixels: Record<string, never>;
  "mood-mix": { counts: { rating: RatingKey; days: number }[] };
  "good-share": { percent: number };
  "day-by-day": { days: { date: DateKey; rating: number | null }[] };
  "month-felt": { rating: RatingKey };
  "best-day": { date: DateKey };
  brightest: { dates: DateKey[] };
  week: { ratings: (number | null)[] };
  "best-weekday": { weekday: number; rating: number };
  weekend: { weekdays: number; weekend: number };
  halves: { first: number; second: number };
  streak: { count: number; start: DateKey; end: DateKey };
  "days-checked": { count: number; total: number };
  "check-ins": { count: number };
  "day-slot": { slot: DaySlot };
  numbers: {
    days: number;
    checkIns: number;
    photos: number;
    tags: number;
    people: number;
    emotions: number;
  };
  "pixels-photos": { photos: StoryPhoto[] };
  "photo-hero": { photo: StoryPhoto };
  "photo-trio": { photos: StoryPhoto[] };
  "photo-grid": { photos: StoryPhoto[] };
  "photo-mosaic": { photos: StoryPhoto[] };
  "photo-film": { photos: StoryPhoto[] };
  "photo-polaroid": { photo: StoryPhoto };
  "best-day-photo": { date: DateKey; photo: StoryPhoto };
  "photo-count": { count: number; photos: StoryPhoto[] };
  "photo-calendar": { photos: StoryPhoto[] };
  "photo-moods": { photos: StoryPhoto[] };
  "top-tags": { tags: Counted[] };
  "top-tag": { tag: Counted };
  "tag-cloud": { tags: Counted[] };
  "lifted-tags": { tags: Counted[] };
  "tag-days": { tagId: string; dates: DateKey[] };
  "tag-count": { count: number };
  "top-emotions": { emotions: Counted[] };
  "top-emotion": { emotion: Counted };
  "emotion-cloud": { emotions: Counted[] };
  "good-day-emotions": { emotions: Counted[] };
  "connected-with": { people: Counted[] };
  "most-connected": { person: Counted };
  "people-count": { count: number };
  "new-people": { personIds: string[] };
  "person-days": { personId: string; dates: DateKey[] };
  nights: { nights: { date: DateKey; quality: number | null }[] };
  "good-nights": { count: number; total: number };
  "sleep-pixels": { nights: { date: DateKey; quality: number }[] };
  "sleep-mood": { good: number; rough: number };
  places: { places: { name: string; days: number }[] };
  trip: { city: string; start: DateKey; end: DateKey };
  "year-so-far": { year: number };
  "days-left": { year: number; left: number };
}

/** Id of a share card. */
export type ShareCardId = keyof ShareCardData;

/** One card the carousel can show: its id and its data. */
export type ShareCardItem = {
  [Id in ShareCardId]: { id: Id; data: ShareCardData[Id] };
}[ShareCardId];

/** Slides the deck already built, so cards reuse their rules. */
export interface ShareCardSlides {
  bestDay: BestDaySlide | null;
  positiveTags: PositiveTagsSlide | null;
  newPeople: NewPeopleSlide | null;
  comingUp: ComingUpSlide | null;
  /** Bright photos, one per file, brightest day first. */
  photos: StoryPhoto[];
}

interface Source {
  input: RecapInput;
  slides: ShareCardSlides;
}

const GOOD_MIN = RATING_MAPPING.good;
const SLEEP_GOOD_MIN = 3;
const SLEEP_ROUGH_MAX = 1;

/** Rounded mean rating as its key. */
export const toRatingKey = (rating: number): RatingKey =>
  RATING_KEYS.find((key) => RATING_MAPPING[key] === Math.round(rating)) ??
  "neutral";

const mean = (values: number[]) =>
  values.length === 0
    ? null
    : values.reduce((sum, value) => sum + value, 0) / values.length;

/** Every date of the period. */
const periodDates = (input: RecapInput) =>
  Array.from(
    { length: daysBetween(input.period.start, input.period.end) + 1 },
    (_, index) =>
      dayjs(input.period.start).add(index, "day").format("YYYY-MM-DD")
  );

/** Days per key, most first, from `keysOf` of each day. */
const countDays = (
  days: RecapDay[],
  keysOf: (day: RecapDay) => Iterable<string>
): Counted[] => {
  const counts = new Map<string, number>();
  for (const day of days) {
    for (const key of new Set(keysOf(day))) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([id, count]) => ({ id, days: count }))
    .sort((a, b) => b.days - a.days);
};

const tagsOf = (input: RecapInput) => {
  if (!input.steps.has("tags")) {
    return [];
  }
  const active = new Set(getActiveTags(input.tags).map((tag) => tag.id));
  return countDays(input.days, (day) =>
    day.items.flatMap((item) => item.tags.map((tag) => tag.id))
  ).filter((tag) => active.has(tag.id));
};

const emotionsOf = (input: RecapInput, days = input.days) =>
  input.steps.has("emotions")
    ? countDays(days, (day) => day.items.flatMap((item) => item.emotions))
    : [];

const peopleOf = (input: RecapInput): Counted[] =>
  input.steps.has("people")
    ? connectedPeople(input).map((person) => ({
        id: person.personId,
        days: person.days,
      }))
    : [];

/** Sleep of each day of the period, `null` without sleep. */
const nightsOf = (input: RecapInput) => {
  if (!input.steps.has("sleep")) {
    return [];
  }
  const byDate = new Map(input.days.map((day) => [day.date, day]));
  return periodDates(input).map((date) => {
    const day = byDate.get(date);
    return { date, quality: day ? getDaySleep(day) : null };
  });
};

const datesWith = (input: RecapInput, has: (item: LogItem) => boolean) =>
  input.days.flatMap((day) => (day.items.some(has) ? [day.date] : []));

/** Longest run of days in a row with a check-in. */
const longestStreak = (days: RecapDay[]) => {
  let best = { count: 0, start: "", end: "" };
  let run = { count: 0, start: "", end: "" };
  for (const day of days) {
    run =
      run.count > 0 && daysBetween(run.end, day.date) === 1
        ? { ...run, count: run.count + 1, end: day.date }
        : { count: 1, start: day.date, end: day.date };
    if (run.count > best.count) {
      best = run;
    }
  }
  return best;
};

const slotOf = (item: LogItem): DaySlot => {
  const hour = dayjs(item.dateTime).hour();
  if (hour >= 5 && hour < 12) {
    return "morning";
  }
  if (hour >= 12 && hour < 17) {
    return "afternoon";
  }
  return hour >= 17 && hour < 22 ? "evening" : "night";
};

/** Mean rating per weekday, Sunday (0) to Saturday (6). */
const weekdayRatings = (days: RecapDay[]) =>
  Array.from({ length: 7 }, (_, weekday) =>
    mean(
      days.flatMap((day) =>
        dayjs(day.date).day() === weekday ? [getDayRating(day)] : []
      )
    )
  );

const isWeekend = (day: RecapDay) => [0, 6].includes(dayjs(day.date).day());

/** Mean rating of each day that passes `test`, in one pass. */
const ratingsWhere = (days: RecapDay[], test: (day: RecapDay) => boolean) =>
  days.flatMap((day) => (test(day) ? [getDayRating(day)] : []));

const when = <T>(isShown: boolean, data: T) => (isShown ? data : null);

const photoCards = (photos: StoryPhoto[]) => ({
  "pixels-photos": when(photos.length >= 3, { photos }),
  "photo-hero": photos[0] ? { photo: photos[0] } : null,
  "photo-trio": when(photos.length >= 3, { photos: photos.slice(0, 3) }),
  "photo-grid": when(photos.length >= 4, { photos: photos.slice(0, 4) }),
  "photo-mosaic": when(photos.length >= 9, { photos: photos.slice(0, 9) }),
  "photo-film": when(photos.length >= 4, {
    photos: photos.slice(0, 4).sort((a, b) => a.date.localeCompare(b.date)),
  }),
  "photo-polaroid": photos[1] ? { photo: photos[1] } : null,
  "photo-count": when(photos.length >= 5, {
    count: photos.length,
    photos: photos.slice(0, 3),
  }),
  "photo-calendar": when(photos.length >= 5, { photos }),
  "photo-moods": when(photos.length >= 6, { photos: photos.slice(0, 6) }),
});

/** Builder per card id. Order here is the carousel order. */
const BUILDERS = {
  pixels: () => ({}),
  "photo-hero": ({ slides }) => photoCards(slides.photos)["photo-hero"],
  "mood-mix": ({ input }) => {
    const counts = [...RATING_KEYS].map((rating) => ({
      rating,
      days: input.days.filter(
        (day) => toRatingKey(getDayRating(day)) === rating
      ).length,
    }));
    return when(counts.filter((row) => row.days > 0).length >= 2, { counts });
  },
  "top-tags": ({ input }) => {
    const tags = tagsOf(input).slice(0, 3);
    return when(tags.length >= 3, { tags });
  },
  "photo-trio": ({ slides }) => photoCards(slides.photos)["photo-trio"],
  "good-share": ({ input }) => {
    const good = input.days.filter(
      (day) => Math.round(getDayRating(day)) >= GOOD_MIN
    ).length;
    return when(good > 0, {
      percent: Math.round((good / Math.max(1, input.days.length)) * 100),
    });
  },
  "top-emotions": ({ input }) => {
    const emotions = emotionsOf(input).slice(0, 3);
    return when(emotions.length >= 3, { emotions });
  },
  "best-day": ({ slides }) =>
    slides.bestDay ? { date: slides.bestDay.date } : null,
  "connected-with": ({ input }) => {
    const people = peopleOf(input).slice(0, 5);
    return when(people.length >= 2, { people });
  },
  "photo-grid": ({ slides }) => photoCards(slides.photos)["photo-grid"],
  "day-by-day": ({ input }) => {
    const byDate = new Map(input.days.map((day) => [day.date, day]));
    return {
      days: periodDates(input).map((date) => {
        const day = byDate.get(date);
        return { date, rating: day ? getDayRating(day) : null };
      }),
    };
  },
  nights: ({ input }) => {
    const nights = nightsOf(input);
    return when(nights.filter((night) => night.quality !== null).length >= 7, {
      nights,
    });
  },
  "top-tag": ({ input }) => {
    const [tag] = tagsOf(input);
    return tag && tag.days >= 3 ? { tag } : null;
  },
  "month-felt": ({ input }) => {
    const rating = mean(input.days.map(getDayRating));
    return rating === null ? null : { rating: toRatingKey(rating) };
  },
  "photo-film": ({ slides }) => photoCards(slides.photos)["photo-film"],
  "top-emotion": ({ input }) => {
    const [emotion] = emotionsOf(input);
    return emotion && emotion.days >= 3 ? { emotion } : null;
  },
  brightest: ({ input }) => {
    const dates = input.days
      .filter((day) => getDayRating(day) > RATING_MAPPING.neutral)
      .sort((a, b) => getDayRating(b) - getDayRating(a))
      .slice(0, 3)
      .map((day) => day.date);
    return when(dates.length === 3, { dates });
  },
  "most-connected": ({ input }) => {
    const [person] = peopleOf(input);
    return person && person.days >= 3 ? { person } : null;
  },
  streak: ({ input }) => {
    const streak = longestStreak(input.days);
    // Every check-in day in one run says what "days-checked" says.
    return when(streak.count >= 3 && streak.count < input.days.length, streak);
  },
  "photo-polaroid": ({ slides }) => photoCards(slides.photos)["photo-polaroid"],
  week: ({ input }) => {
    const ratings = weekdayRatings(input.days);
    return when(ratings.filter((rating) => rating !== null).length >= 5, {
      ratings,
    });
  },
  "tag-cloud": ({ input }) => {
    const tags = tagsOf(input).slice(0, 12);
    return when(tags.length >= 6, { tags });
  },
  "best-day-photo": ({ slides }) => {
    const date = slides.bestDay?.date;
    const photo = slides.photos.find((item) => item.date === date);
    return date && photo ? { date, photo } : null;
  },
  "good-nights": ({ input }) => {
    const slept = nightsOf(input).filter((night) => night.quality !== null);
    const count = slept.filter(
      (night) => (night.quality ?? 0) >= SLEEP_GOOD_MIN
    ).length;
    return when(slept.length >= 7 && count >= 3, {
      count,
      total: slept.length,
    });
  },
  "days-checked": ({ input }) => ({
    count: input.days.length,
    total: periodDates(input).length,
  }),
  "emotion-cloud": ({ input }) => {
    const emotions = emotionsOf(input).slice(0, 12);
    return when(emotions.length >= 6, { emotions });
  },
  "people-count": ({ input }) => {
    const count = peopleOf(input).length;
    return when(count >= 3, { count });
  },
  "photo-mosaic": ({ slides }) => photoCards(slides.photos)["photo-mosaic"],
  "best-weekday": ({ input }) => {
    const ratings = weekdayRatings(input.days);
    let best: { weekday: number; rating: number } | null = null;
    for (const [weekday, rating] of ratings.entries()) {
      if (rating !== null && (best === null || rating > best.rating)) {
        best = { weekday, rating };
      }
    }
    return when(ratings.filter((rating) => rating !== null).length >= 5, best);
  },
  "lifted-tags": ({ slides }) => {
    const rows = slides.positiveTags?.rows ?? [];
    return when(rows.length > 0, {
      tags: rows.slice(0, 3).map((row) => ({ id: row.tagId, days: row.days })),
    });
  },
  "sleep-pixels": ({ input }) => {
    const nights = nightsOf(input).flatMap((night) =>
      night.quality === null
        ? []
        : [{ date: night.date, quality: night.quality }]
    );
    return when(nights.length >= 7, { nights });
  },
  "check-ins": ({ input }) => {
    const count = input.days.reduce((sum, day) => sum + day.items.length, 0);
    // One check-in a day says what "days-checked" says.
    return when(count > input.days.length, { count });
  },
  "new-people": ({ slides }) => {
    const people = slides.newPeople?.people ?? [];
    return when(people.length > 0, {
      personIds: people.slice(0, 6).map((person) => person.personId),
    });
  },
  "photo-count": ({ slides }) => photoCards(slides.photos)["photo-count"],
  weekend: ({ input }) => {
    const weekend = mean(ratingsWhere(input.days, isWeekend));
    const weekdays = mean(ratingsWhere(input.days, (day) => !isWeekend(day)));
    return weekend === null || weekdays === null ? null : { weekdays, weekend };
  },
  "tag-days": ({ input }) => {
    const [tag] = tagsOf(input);
    return tag && tag.days >= 3
      ? {
          tagId: tag.id,
          dates: datesWith(input, (item) =>
            item.tags.some(({ id }) => id === tag.id)
          ),
        }
      : null;
  },
  "good-day-emotions": ({ input }) => {
    const good = input.days.filter(
      (day) => Math.round(getDayRating(day)) >= GOOD_MIN
    );
    const emotions = emotionsOf(input, good).slice(0, 5);
    return when(emotions.length >= 3, { emotions });
  },
  halves: ({ input }) => {
    const middle = dayjs(input.period.start)
      .add(15, "day")
      .format("YYYY-MM-DD");
    const first = mean(ratingsWhere(input.days, (day) => day.date < middle));
    const second = mean(ratingsWhere(input.days, (day) => day.date >= middle));
    return first === null || second === null ? null : { first, second };
  },
  "photo-calendar": ({ slides }) => photoCards(slides.photos)["photo-calendar"],
  "person-days": ({ input }) => {
    const [person] = peopleOf(input);
    return person && person.days >= 3
      ? {
          personId: person.id,
          dates: datesWith(input, (item) =>
            item.people.some(({ id }) => id === person.id)
          ),
        }
      : null;
  },
  "sleep-mood": ({ input }) => {
    const nightly = input.days.flatMap((day) => {
      const quality = getDaySleep(day);
      return quality === null ? [] : [{ quality, rating: getDayRating(day) }];
    });
    const good = nightly.filter((night) => night.quality >= SLEEP_GOOD_MIN);
    const rough = nightly.filter((night) => night.quality <= SLEEP_ROUGH_MAX);
    return input.steps.has("sleep") && good.length >= 2 && rough.length >= 2
      ? {
          good: mean(good.map((night) => night.rating)) ?? 0,
          rough: mean(rough.map((night) => night.rating)) ?? 0,
        }
      : null;
  },
  "day-slot": ({ input }) => {
    const counts = new Map<DaySlot, number>();
    for (const item of input.days.flatMap((day) => day.items)) {
      counts.set(slotOf(item), (counts.get(slotOf(item)) ?? 0) + 1);
    }
    let top: { slot: DaySlot; count: number } | null = null;
    for (const [slot, count] of counts) {
      if (top === null || count > top.count) {
        top = { slot, count };
      }
    }
    return top ? { slot: top.slot } : null;
  },
  places: ({ input }) => {
    const visits = getPlaceVisits(input);
    if (!visits) {
      return null;
    }
    const places = [
      ...visits.trips.map((trip) => ({ name: trip.city, days: trip.days })),
      ...visits.spots.map((spot) => ({
        name: spot.name,
        days: spot.dates.length,
      })),
    ].slice(0, 5);
    return when(places.length >= 2, { places });
  },
  "tag-count": ({ input }) => {
    const count = tagsOf(input).length;
    return when(count >= 3, { count });
  },
  "photo-moods": ({ slides }) => photoCards(slides.photos)["photo-moods"],
  trip: ({ input }) => {
    const [trip] = [...(getPlaceVisits(input)?.trips ?? [])].sort(
      (a, b) => b.days - a.days
    );
    return trip ? { city: trip.city, start: trip.start, end: trip.end } : null;
  },
  numbers: ({ input }) => ({
    days: input.days.length,
    checkIns: input.days.reduce((sum, day) => sum + day.items.length, 0),
    photos: input.days.reduce(
      (sum, day) =>
        sum + day.items.reduce((count, item) => count + item.photos.length, 0),
      0
    ),
    tags: tagsOf(input).length,
    people: peopleOf(input).length,
    emotions: emotionsOf(input).length,
  }),
  "pixels-photos": ({ slides }) => photoCards(slides.photos)["pixels-photos"],
  "year-so-far": ({ input }) => {
    const year = dayjs(input.period.start).year();
    const months = new Set(
      input.history.flatMap((day) =>
        day.date.startsWith(`${year}-`) ? [day.date.slice(0, 7)] : []
      )
    );
    return when(months.size >= 2, { year });
  },
  "days-left": ({ slides }) =>
    slides.comingUp
      ? { year: slides.comingUp.year, left: slides.comingUp.left }
      : null,
} satisfies {
  [Id in ShareCardId]: (source: Source) => ShareCardData[Id] | null;
};

/** Every card id in carousel order. */
// SAFETY: Object.keys of a literal object returns exactly its declared keys.
export const SHARE_CARD_IDS = Object.keys(BUILDERS) as ShareCardId[];

const build = <Id extends ShareCardId>(
  id: Id,
  source: Source
): ShareCardItem | null => {
  const data = BUILDERS[id](source);
  if (data === null) {
    return null;
  }
  // SAFETY: `data` comes from the builder of `id`, so it matches `id`.
  const item = { id, data } as ShareCardItem;
  return item;
};

/**
 * Share cards of the period with data, in carousel order. The pixel card
 * is always first. Photos come only from bright days.
 */
export const buildShareCards = (
  input: RecapInput,
  slides: ShareCardSlides
): ShareCardItem[] =>
  SHARE_CARD_IDS.flatMap((id) => {
    const item = build(id, { input, slides });
    return item ? [item] : [];
  });
