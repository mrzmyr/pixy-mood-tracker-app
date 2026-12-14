import type { ConfigurableLoggerStep } from "@/constants/logger-steps";
import type { LogItem } from "@/features/logs";
import type { Tag, TagCategory } from "@/features/tags";
import type { EffectSignal } from "./correlation";

/** Part of the app a card reads from. */
export type RecapModule =
  | "mood"
  | "emotions"
  | "people"
  | "location"
  | "tags"
  | "sleep"
  | "photos";

/** Kind of statement a card makes. Each card type has exactly one. */
export type CardFamily = "summary" | "pattern";

/** How sure a card is. Weak signals never become cards. */
export type Signal = "strong" | "medium";

/** Length of a recap. Each kind maps to calendar boundaries. */
export type PeriodKind = "month" | "year";

/** `YYYY-MM-DD`, as in `LogItem.date`. */
export type DateKey = string;

/** Calendar period of a recap. `end` is the last day, inclusive. */
export interface Period {
  kind: PeriodKind;
  start: DateKey;
  end: DateKey;
}

/** All entries of one calendar day. Cards count days, not entries. */
export interface RecapDay {
  date: DateKey;
  items: LogItem[];
}

/** Everything a card rule reads. Built once per period by the screen. */
export interface RecapInput {
  period: Period;
  today: DateKey;
  /** Oldest entry of the user, `null` without entries. */
  firstEntryDate: DateKey | null;
  /** Days of `period` with at least one entry, oldest first. */
  days: RecapDay[];
  /** Every day with an entry, oldest first. Rules look back with it. */
  history: RecapDay[];
  /** Location setting on and available. */
  locationEnabled: boolean;
  /** Logger steps the user has on. */
  steps: ReadonlySet<ConfigurableLoggerStep>;
  reminderEnabled: boolean;
  tags: Tag[];
  tagCategories: TagCategory[];
  /** Ids of people that still exist. Cards never name deleted people. */
  personIds: ReadonlySet<string>;
}

/** Night of the period: sleep 0 (very bad) to 4 (very good), or `null`. */
export interface SleepNight {
  date: DateKey;
  sleep: number | null;
}

/** Person and connected days in the period. */
export interface ConnectedPerson {
  personId: string;
  days: number;
}

/** Days away from home in one city, gaps of up to 2 days allowed. */
export interface Trip {
  city: string;
  start: DateKey;
  end: DateKey;
  days: number;
}

/** Describes the year: its pixels and its best and hardest month. No causes. */
export type SummaryCard =
  | { type: "year-pixels"; days: number }
  /** First days of the months. `hardest` is `null` with one month only. */
  | { type: "best-month"; best: DateKey; hardest: DateKey | null };

/** One driver in a pattern list: id, label for places, and its effect. */
export interface EffectRow {
  id: string;
  /** Place name; tags, categories, and people resolve their name by id. */
  label: string | null;
  delta: number;
  signal: EffectSignal;
}

/** A driver goes with an outcome over enough days. Never a cause. */
export type PatternCard =
  | {
      type: "what-moves";
      tags: EffectRow[];
      categories: EffectRow[];
      places: EffectRow[];
    }
  | { type: "people-mood"; people: EffectRow[] };

/** Card data. `type` selects meta in `CARD_TYPES` and the body component. */
export type RecapCard = SummaryCard | PatternCard;

/** Key of a card type in `CARD_TYPES`. */
export type CardType = RecapCard["type"];

/** Fixed facts of a card type. Same for every card of that type. */
export interface CardMeta {
  family: CardFamily;
  modules: RecapModule[];
  signal: Signal;
  /** Recaps this card fits. */
  periods: PeriodKind[];
}
