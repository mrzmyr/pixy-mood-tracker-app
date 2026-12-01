import type {
  CardMeta,
  CardType,
  PatternCard,
  RecapCard,
  SummaryCard,
} from "./types";

/** Family, modules, signal, and fitting recaps of every card type. */
export const CARD_TYPES: Record<CardType, CardMeta> = {
  "year-pixels": {
    family: "summary",
    modules: ["mood"],
    signal: "strong",
    periods: ["year"],
  },
  "best-month": {
    family: "summary",
    modules: ["mood"],
    signal: "strong",
    periods: ["year"],
  },
  "what-moves": {
    family: "pattern",
    modules: ["tags", "mood"],
    signal: "strong",
    periods: ["year"],
  },
  "people-mood": {
    family: "pattern",
    modules: ["people", "mood"],
    signal: "medium",
    periods: ["year"],
  },
};

/**
 * Stable id of a card: its type plus the person, tag, or emotion it is
 * about. Two cards of one type can show at once, for two tags.
 */
export const getCardId = (card: RecapCard) => {
  const subject =
    ("personId" in card && card.personId) ||
    ("tagId" in card && card.tagId) ||
    ("emotion" in card && card.emotion) ||
    ("mode" in card && card.mode) ||
    "";
  return `${card.type}:${subject}`;
};

/** Summaries describe the year: its pixels and its best month. */
export const isSummaryCard = (card: RecapCard): card is SummaryCard =>
  CARD_TYPES[card.type].family === "summary";

/** Patterns: a driver goes with an outcome over enough days. */
export const isPatternCard = (card: RecapCard): card is PatternCard =>
  CARD_TYPES[card.type].family === "pattern";
