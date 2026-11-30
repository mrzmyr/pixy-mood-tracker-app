import { useState } from "react";
import { useLogState } from "@/features/logs";
import { useStoreReviewPrompt } from "@/features/review";
import { useAnalytics } from "@/state/analytics";
import type { AnalyticsEvents } from "@/state/analytics/events";
import type { ShareChoice } from "./share-cards/carousel";
import { SHARE_CARD_STYLES, defaultShareStyle } from "./share-cards/styles";
import type { SharedCard } from "./share-frame";
import type { SlideContext } from "./slides";
import type { StorySlide } from "./types";
import { useShareFrame } from "./use-share-frame";

/** Picked share card of the last slide, in its style; `null` elsewhere. */
const pickedCard = (slide: StorySlide, choice: ShareChoice) => {
  const item = slide.type === "share" ? slide.cards[choice.card] : undefined;
  const look = SHARE_CARD_STYLES[choice.style];
  return item && look ? { item, look } : null;
};

const sharedEvent = (slide: StorySlide, card: SharedCard | null) => {
  const event: AnalyticsEvents["recaps:story_shared"] = {
    slide_type: slide.type,
  };
  if (card) {
    event.card_id = card.item.id;
    event.style_id = card.look.id;
  }
  return event;
};

/**
 * Share of a story slide as an image, and the card and style picked on the
 * last slide. The style follows the sky until the user picks one. Render
 * `frame` before the story, so the story covers it.
 */
export const useStoryShare = ({
  ctx,
  dialogTitle,
}: {
  ctx: SlideContext;
  dialogTitle: string;
}) => {
  const analytics = useAnalytics();
  const logState = useLogState();
  const requestStoreReviewPrompt = useStoreReviewPrompt();
  const { isSharing, share: shareFrame, frame } = useShareFrame();
  const [picked, setPicked] = useState<{
    card: number;
    style: number | null;
  }>({ card: 0, style: null });
  const choice: ShareChoice = {
    card: picked.card,
    style: picked.style ?? defaultShareStyle(ctx.isDark),
  };

  /**
   * Shares `slide`: a calm card with the heading, the slide's content, and
   * the app, drawn behind the story (`ShareFrame`). The last slide sends
   * the picked share card in its style.
   */
  const share = (slide: StorySlide) => {
    const card = pickedCard(slide, choice);
    shareFrame({
      slide,
      ctx,
      card,
      dialogTitle,
      onShared: () => {
        analytics.track("recaps:story_shared", sharedEvent(slide, card));
        requestStoreReviewPrompt({
          kind: "content_shared",
          entriesCount: logState.items.length,
        });
      },
    });
  };

  return { isSharing, frame, share, choice, setChoice: setPicked };
};
