import { ShareCarousel } from "./share-cards/carousel";
import type { ShareChoice } from "./share-cards/carousel";
import type { SlideContext } from "./slides";
import type { ShareSlide } from "./types";

/**
 * Last slide, on the sky: share cards to swipe through, a strip of card
 * styles below, and a full-width Share button in the bottom bar. No free
 * sky is left, so Cloudy stays away.
 */
export const StoryFinale = ({
  ctx,
  slide,
  choice,
  onChoice,
}: {
  ctx: SlideContext;
  slide: ShareSlide;
  choice: ShareChoice;
  onChoice: (choice: ShareChoice) => void;
}) => (
  <ShareCarousel
    ctx={ctx}
    cards={slide.cards}
    choice={choice}
    onChoice={onChoice}
  />
);
