import { CARD_TYPES } from "./card-types";
import { peopleMood, whatMoves } from "./cards/patterns";
import { bestMonth, yearPixels } from "./cards/stats";
import type { CardFamily, RecapCard, RecapInput } from "./types";

/** One card, several cards (one per person or tag), or none. */
type Rule = (input: RecapInput) => RecapCard | RecapCard[] | null;

const RULES: Rule[] = [yearPixels, bestMonth, whatMoves, peopleMood];

const FAMILY_ORDER: CardFamily[] = ["summary", "pattern"];

/**
 * Cards of `input.period`, in family order, only types that fit it. Inside
 * a family, rule order sets the order. No cards for periods that end
 * before the first entry.
 */
export const buildCards = (input: RecapInput): RecapCard[] => {
  if (
    input.firstEntryDate === null ||
    input.period.end < input.firstEntryDate
  ) {
    return [];
  }
  const cards: RecapCard[] = [];
  for (const rule of RULES) {
    for (const card of [rule(input) ?? []].flat()) {
      if (CARD_TYPES[card.type].periods.includes(input.period.kind)) {
        cards.push(card);
      }
    }
  }
  return cards.sort(
    (a, b) =>
      FAMILY_ORDER.indexOf(CARD_TYPES[a.type].family) -
      FAMILY_ORDER.indexOf(CARD_TYPES[b.type].family)
  );
};
