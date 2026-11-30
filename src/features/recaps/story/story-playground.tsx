import noop from "lodash/noop";
import { useState } from "react";
import { View } from "react-native";
import { StoryText } from "./parts";
import { getPlaygroundPages } from "./playground-pages";
import type { PlaygroundData, PlaygroundPage } from "./playground-pages";
import { SlideContent } from "./slides";
import { getStoryTheme } from "./theme";
import { ShareContactSheet } from "./share-cards/contact-sheet";
import type { ShareChoice } from "./share-cards/carousel";
import { SHARE_CARD_STYLES, defaultShareStyle } from "./share-cards/styles";
import { StoryFinale } from "./story-finale";
import { StoryPlayer } from "./story-player";
import type { PlayerSlide } from "./story-player";
import { StoryShareButton } from "./story-share-button";
import { useShareFrame } from "./use-share-frame";

/** Share slide with every card that has data, for the contact sheets. */
const SHARE_DECK = "share/0";

/**
 * Story player over the pages of `deck`. Slides wait for a tap instead of
 * moving on. Share captures the slide as in the app; feedback is left out.
 * `share-sheet/<style>`: every share card in one style.
 * `share-styles/<card>`: one share card in every style.
 */
export const RecapStoryPlayground = ({
  deck,
  data,
  isDark,
  onClose,
}: {
  /** Deck id from `PLAYGROUND_SECTIONS`. */
  deck: string;
  data: PlaygroundData;
  isDark: boolean;
  onClose: () => void;
}) => {
  const [sheet, position] = deck.split("/");
  const isSheet = sheet === "share-sheet" || sheet === "share-styles";
  const pages = getPlaygroundPages(isSheet ? SHARE_DECK : deck, data, isDark);
  const { isSharing, share: shareFrame, frame } = useShareFrame();
  const [picks, setPicks] = useState<ReadonlyMap<number, string>>(new Map());
  const [choice, setChoice] = useState<ShareChoice>({
    card: 0,
    style: defaultShareStyle(isDark),
  });

  const contentOf = ({ slide, ctx }: PlaygroundPage, index: number) =>
    slide.type === "share" ? (
      <StoryFinale
        ctx={ctx}
        slide={slide}
        choice={choice}
        onChoice={setChoice}
      />
    ) : (
      <SlideContent
        slide={slide}
        ctx={ctx}
        quiz={{
          picked: picks.get(index) ?? null,
          onPick: (personId) =>
            setPicks((current) => new Map([...current, [index, personId]])),
        }}
      />
    );

  const share = (page: PlaygroundPage | undefined) => {
    if (!page) {
      return;
    }
    const item =
      page.slide.type === "share" ? page.slide.cards[choice.card] : undefined;
    const look = SHARE_CARD_STYLES[choice.style];
    shareFrame({
      slide: page.slide,
      ctx: page.ctx,
      card: item && look ? { item, look } : null,
      dialogTitle: "Playground",
      onShared: noop,
    });
  };

  const slides: PlayerSlide[] = pages.map((page, index) => ({
    key: `${index}-${page.label}`,
    theme: getStoryTheme(isDark),
    // No timer: the playground holds each slide until a tap.
    isWaiting: true,
    content: contentOf(page, index),
  }));

  if (slides.length === 0) {
    return null;
  }

  const [sharePage] = pages;
  if (isSheet && sharePage?.slide.type === "share") {
    const index = Number(position ?? 0);
    return (
      <ShareContactSheet
        ctx={sharePage.ctx}
        cards={sharePage.slide.cards}
        mode={sheet === "share-sheet" ? { style: index } : { card: index }}
      />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {frame}
      <StoryPlayer
        slides={slides}
        onClose={onClose}
        onSlideShown={noop}
        isPaused={isSharing}
        renderBottom={(index, theme) => {
          const page = pages[index];
          const isFinale = page?.slide.type === "share";
          return (
            <View style={{ gap: 8 }} pointerEvents="box-none">
              <StoryText kind="label" theme={theme} tone="muted">
                {page?.label ?? "No slides"}
              </StoryText>
              <View
                pointerEvents="box-none"
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <StoryShareButton
                  theme={theme}
                  prominent={isFinale}
                  disabled={isSharing}
                  onPress={() => share(page)}
                />
              </View>
            </View>
          );
        }}
      />
    </View>
  );
};
