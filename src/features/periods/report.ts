import { RATING_MAPPING } from "@/constants/ratings";
import type { LogItem } from "@/features/logs";
import { getAverageSleepQuality } from "@/features/logs";
import type { BirthControl } from "@/state/settings/periods";

const DAY_MS = 86_400_000;

/** First and last day of the strip, counted from the first bleeding day. */
const STRIP_START = -7;
const STRIP_END = 9;
/** Days shown per period: the week before, then 10 days from the first day. */
export const STRIP_OFFSETS = Array.from(
  { length: STRIP_END - STRIP_START + 1 },
  (_, index) => STRIP_START + index
);
/** Place of the first bleeding day in {@link STRIP_OFFSETS}. */
export const FIRST_DAY_INDEX = -STRIP_START;

/**
 * Rules of the comparison. The two weeks, days per week, and number of
 * periods follow C-PASS (https://pmc.ncbi.nlm.nih.gov/articles/PMC5205545/):
 * days -7 to -1 against days 4 to 10 of the period. The other values are
 * starting points without a source.
 */
const RULES = {
  before: [-7, -1],
  after: [3, 9],
  minDaysPerWeek: 3,
  minPeriods: 2,
  /** Mood steps between the two weeks that count as a change. */
  minChange: 0.5,
  /** Share of periods that need the change. */
  minShare: 0.6,
  /** Mean mood after the period below this counts as low all month. */
  lowMood: 3,
  /** Newest periods that count, about one year. */
  maxPeriods: 12,
  /** Bleeding days with a gap up to this many days are one period. */
  maxGapDays: 2,
  /** A cycle this many times the median hides a forgotten period. */
  missedCycleFactor: 1.7,
  /** Known cycles needed before Pixy asks for a forgotten period. */
  missedMinCycles: 3,
  /** Mean sleep quality of a day at or below this is poor (bad = 1). */
  poorSleep: 1,
  /** Share of days a symptom needs in one of the two weeks to show up. */
  symptomMinShare: 0.24,
  /** Extra share in the week before to name the symptom in the sentence. */
  symptomMinRise: 0.25,
} as const;

/** Symptoms read from check-in steps people already use. */
export type Symptom = "tired" | "poor_sleep";
const SYMPTOMS: Symptom[] = ["tired", "poor_sleep"];

interface Day {
  /** Mean rating, 0 (worst) to 6 (best). */
  mood: number;
  symptoms: Record<Symptom, boolean | null>;
}

/** One period and the moods around it. */
export interface Period {
  /** First bleeding day, `YYYY-MM-DD`. */
  start: string;
  /** Days from the first to the last bleeding day. */
  length: number;
  /** Days to the next period, `null` for the newest one. */
  cycleLength: number | null;
  /** Mean mood per strip day, `null` without an entry. */
  moods: (number | null)[];
  /** Mean mood of the week before, `null` with too few entries. */
  before: number | null;
  /** Mean mood of the week after the first 3 days, like `before`. */
  after: number | null;
}

/**
 * What the report says. `few`: periods, but too few moods around them.
 * `low_always`: lower before the period and low after it. `hidden`: no
 * periods to compare.
 */
export type ReportKind =
  | "hidden"
  | "empty"
  | "one"
  | "few"
  | "low"
  | "high"
  | "same"
  | "low_always";

interface Result {
  kind: ReportKind;
  /** Periods with the change `kind` names, out of `usableCount`. */
  hits: number;
}

/** Everything the card and the details screen show. */
export interface PeriodReport extends Result {
  /** Newest first. */
  periods: Period[];
  /** Periods with enough moods to compare. */
  usableCount: number;
  /** Mean mood per strip day over the compared periods. */
  moods: (number | null)[];
  /** Usual period length, for the marker below the strip. */
  length: number;
  /** Share of days per strip day, 0 to 1. */
  symptoms: { symptom: Symptom; shares: number[]; isBefore: boolean }[];
  /** Newest cycle that is long enough to hide a period. */
  missed: { start: string; month: string } | null;
}

const toDayNumber = (date: string) => Math.round(Date.parse(date) / DAY_MS);
const toDate = (day: number) =>
  new Date(day * DAY_MS).toISOString().slice(0, 10);

const mean = (values: number[]) =>
  values.length === 0
    ? null
    : values.reduce((sum, value) => sum + value, 0) / values.length;

const isNumber = (value: number | null): value is number => value !== null;

/** Values of the strip days in `range`, both ends included. */
const pick = <T>(strip: T[], [from, to]: readonly [number, number]) =>
  strip.slice(from - STRIP_START, to - STRIP_START + 1);

/** Dates with bleeding logged in a check-in. Spotting is not a period. */
const getLoggedDays = (items: LogItem[]) =>
  new Set(
    items.flatMap(({ date, menstruation }) =>
      menstruation &&
      menstruation.flow !== "none" &&
      menstruation.flow !== "spotting"
        ? [date]
        : []
    )
  );

/** Bleeding days: check-ins, then the corrections from the calendar. */
export const getBleedingDays = (
  items: LogItem[],
  periodDays: Record<string, boolean>
) => {
  const days = getLoggedDays(items);
  for (const [date, isBleeding] of Object.entries(periodDays)) {
    if (isBleeding) {
      days.add(date);
    } else {
      days.delete(date);
    }
  }
  return days;
};

/** Corrections that turn the days logged in check-ins into `selected`. */
export const toCorrections = (
  items: LogItem[],
  selected: ReadonlySet<string>
): Record<string, boolean> => {
  const logged = getLoggedDays(items);
  return Object.fromEntries([
    ...[...selected].flatMap((date) =>
      logged.has(date) ? [] : [[date, true] as const]
    ),
    ...[...logged].flatMap((date) =>
      selected.has(date) ? [] : [[date, false] as const]
    ),
  ]);
};

/** Days one tap on the first period day fills in. */
const TAP_DAYS = 5;

/**
 * Tap on a calendar day. A selected day is removed. A day next to a period
 * extends it by that day. Any other day starts a period of 5 days, up to
 * today.
 */
export const toggleDay = (
  selected: ReadonlySet<string>,
  date: string,
  today: string
): Set<string> => {
  const next = new Set(selected);
  if (next.delete(date)) {
    return next;
  }
  const day = toDayNumber(date);
  const isNearPeriod = [-2, -1, 1, 2].some((offset) =>
    selected.has(toDate(day + offset))
  );
  for (let offset = 0; offset < (isNearPeriod ? 1 : TAP_DAYS); offset += 1) {
    const added = toDate(day + offset);
    if (added <= today) {
      next.add(added);
    }
  }
  return next;
};

const getDays = (items: LogItem[]) => {
  const byDay = new Map<number, LogItem[]>();
  for (const item of items) {
    const day = toDayNumber(item.date);
    byDay.set(day, [...(byDay.get(day) ?? []), item]);
  }
  const days = new Map<number, Day>();
  for (const [day, dayItems] of byDay) {
    const sleep = getAverageSleepQuality(dayItems);
    days.set(day, {
      mood: mean(dayItems.map((item) => RATING_MAPPING[item.rating])) ?? 0,
      symptoms: {
        tired: dayItems.some((item) => item.emotions?.includes("tired")),
        poor_sleep: sleep === null ? null : sleep <= RULES.poorSleep,
      },
    });
  }
  return days;
};

/** First and last day of each period, oldest first. */
const getSpans = (bleedingDays: ReadonlySet<string>) => {
  const spans: { first: number; last: number }[] = [];
  for (const day of [...bleedingDays].map(toDayNumber).sort((a, b) => a - b)) {
    const span = spans.at(-1);
    if (span && day - span.last <= RULES.maxGapDays) {
      span.last = day;
    } else {
      spans.push({ first: day, last: day });
    }
  }
  return spans;
};

const getPeriods = (
  bleedingDays: ReadonlySet<string>,
  days: Map<number, Day>
): Period[] => {
  const weekMean = (
    moods: (number | null)[],
    range: readonly [number, number]
  ) => {
    const logged = pick(moods, range).filter(isNumber);
    return logged.length < RULES.minDaysPerWeek ? null : mean(logged);
  };
  const spans = getSpans(bleedingDays);
  return spans
    .map(({ first, last }, index) => {
      const moods = STRIP_OFFSETS.map(
        (offset) => days.get(first + offset)?.mood ?? null
      );
      const next = spans.at(index + 1);
      return {
        start: toDate(first),
        length: last - first + 1,
        cycleLength: next ? next.first - first : null,
        moods,
        before: weekMean(moods, RULES.before),
        after: weekMean(moods, RULES.after),
      };
    })
    .slice(-RULES.maxPeriods)
    .reverse();
};

const getSymptoms = (periods: Period[], days: Map<number, Day>) => {
  const starts = periods.map((period) => toDayNumber(period.start));
  return SYMPTOMS.flatMap((symptom) => {
    const shares = STRIP_OFFSETS.map((offset) => {
      const answers = starts.flatMap((start) => {
        const answer = days.get(start + offset)?.symptoms[symptom] ?? null;
        return answer === null ? [] : [Number(answer)];
      });
      return mean(answers) ?? 0;
    });
    const before = mean(pick(shares, RULES.before)) ?? 0;
    const after = mean(pick(shares, RULES.after)) ?? 0;
    return Math.max(before, after) < RULES.symptomMinShare
      ? []
      : [{ symptom, shares, isBefore: before - after >= RULES.symptomMinRise }];
  });
};

const getMissed = (
  periods: Period[],
  isDismissed: (start: string) => boolean
): PeriodReport["missed"] => {
  const cycles = periods
    .flatMap(({ cycleLength }) => (cycleLength === null ? [] : [cycleLength]))
    .sort((a, b) => a - b);
  if (cycles.length < RULES.missedMinCycles) {
    return null;
  }
  const median = cycles[Math.floor((cycles.length - 1) / 2)];
  const period = periods.find(
    ({ start, cycleLength }) =>
      cycleLength !== null &&
      cycleLength >= median * RULES.missedCycleFactor &&
      !isDismissed(start)
  );
  if (!period || period.cycleLength === null) {
    return null;
  }
  const middle = toDayNumber(period.start) + Math.round(period.cycleLength / 2);
  return { start: period.start, month: toDate(middle).slice(0, 7) };
};

const getResult = (usable: { before: number; after: number }[]): Result => {
  const changes = usable.map(({ before, after }) => before - after);
  const lower = changes.filter((change) => change <= -RULES.minChange).length;
  const higher = changes.filter((change) => change >= RULES.minChange).length;
  if (lower / usable.length >= RULES.minShare) {
    const after = mean(usable.map((period) => period.after)) ?? 0;
    return { kind: after < RULES.lowMood ? "low_always" : "low", hits: lower };
  }
  return higher / usable.length >= RULES.minShare
    ? { kind: "high", hits: higher }
    : { kind: "same", hits: 0 };
};

/**
 * Compares the mood in the week before each period with the week after its
 * first 3 days. Pixy records and compares. It never names a condition.
 */
export const getPeriodReport = ({
  items,
  periodDays,
  birthControl,
  isMissedDismissed,
}: {
  items: LogItem[];
  periodDays: Record<string, boolean>;
  birthControl: BirthControl | null;
  /** The user said no period is missing after the one starting on `start`. */
  isMissedDismissed: (start: string) => boolean;
}): PeriodReport => {
  const days = getDays(items);
  const periods = getPeriods(getBleedingDays(items, periodDays), days);
  const usable = periods.flatMap((period) =>
    period.before === null || period.after === null
      ? []
      : [{ ...period, before: period.before, after: period.after }]
  );

  const getKind = (): Result => {
    if (birthControl === "no_bleeding") {
      return { kind: "hidden", hits: 0 };
    }
    if (periods.length < RULES.minPeriods) {
      return { kind: periods.length === 0 ? "empty" : "one", hits: 0 };
    }
    return usable.length < RULES.minPeriods
      ? { kind: "few", hits: 0 }
      : getResult(usable);
  };

  const shown = usable.length === 0 ? periods : usable;
  return {
    ...getKind(),
    periods,
    usableCount: usable.length,
    moods: STRIP_OFFSETS.map((_, index) =>
      mean(shown.flatMap(({ moods }) => moods[index] ?? []))
    ),
    length: Math.round(mean(shown.map((period) => period.length)) ?? 0),
    symptoms: getSymptoms(shown, days),
    missed: getMissed(periods, isMissedDismissed),
  };
};
