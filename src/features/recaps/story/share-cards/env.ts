import chroma from "chroma-js";
import { createContext, use } from "react";
import { RATING_MAPPING } from "@/constants/ratings";
import useColors from "@/hooks/use-colors";
import { createStructuredError } from "@/lib/errors";
import { useSettings } from "@/state/settings";
import type { SlideContext } from "../slides";
import { toRatingKey } from "./data";
import type { ShareCardStyle } from "./styles";

/** Card height per width: 4:5, the portrait size feeds and stories crop least. */
export const CARD_RATIO = 1.25;
/** Inner space of a card. */
export const CARD_PADDING = 22;
/** Height of the header with a one-line title. */
export const CARD_HEADER = 62;
/** Height of the brand row. */
export const CARD_FOOTER = 22;
/** Space between header, body, and brand. */
export const CARD_GAP = 16;

/** Size of a card and of its body, where the content goes. */
export interface CardSize {
  width: number;
  height: number;
  body: { width: number; height: number };
}

/** Card of `width`: 4:5 tall, the body what header, brand, and padding leave. */
export const getCardSize = (width: number): CardSize => {
  const height = Math.round(width * CARD_RATIO);
  return {
    width,
    height,
    body: {
      width: width - CARD_PADDING * 2,
      height:
        height - CARD_PADDING * 2 - CARD_HEADER - CARD_FOOTER - CARD_GAP * 2,
    },
  };
};

/** Style, size, and data of the card being drawn. */
export interface CardEnv {
  look: ShareCardStyle;
  size: CardSize;
  ctx: SlideContext;
}

/** Set by `ShareCardView` around each card. */
export const CardEnvContext = createContext<CardEnv | null>(null);

/** Style, size, and data of the card. Throws outside `ShareCardView`. */
export const useCardEnv = () => {
  const env = use(CardEnvContext);
  if (!env) {
    throw createStructuredError({
      status: "recap_share_card_env_missing",
      message: "Share card drawn outside its card view",
      why: "No CardEnvContext above the card",
      fix: "Render share cards through ShareCardView",
    });
  }
  return env;
};

/** Corner radius of a box of `size` in the card style. */
export const useRadius = () => {
  const { look } = useCardEnv();
  return (size: number) => Math.round(size * look.roundness);
};

/**
 * Color of a mean rating: the user's mood scale, or shades of the accent
 * in mono styles.
 */
export const useMoodColor = () => {
  const { look } = useCardEnv();
  const colors = useColors();
  const { settings } = useSettings();
  const scale = colors.scales[settings.scaleType];
  return (rating: number) => {
    const key = toRatingKey(rating);
    return look.isMono
      ? chroma(look.accent)
          .alpha(0.2 + (0.8 * RATING_MAPPING[key]) / 6)
          .css()
      : scale[key].background;
  };
};
