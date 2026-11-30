import { LinearGradient } from "expo-linear-gradient";
import { useRef, useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import useHaptics from "@/hooks/use-haptics";
import { t } from "@/lib/translation";
import type { SlideContext } from "../slides";
import { STORY_PALETTE, STORY_SCREEN_PADDING, getStoryTheme } from "../theme";
import type { ShareCardItem } from "./data";
import { CARD_RATIO } from "./env";
import { ShareCardView } from "./registry";
import { SHARE_CARD_STYLES } from "./styles";

/** Card and style picked on the last slide. */
export interface ShareChoice {
  card: number;
  style: number;
}

const SWATCH = 40;
/** Accent dot in a swatch. */
const DOT = 12;
/** Swatch with its selection ring. */
const SWATCH_BOX = SWATCH + 10;
const STRIP_GAP = 16;
const CARD_GAP = 12;
/** Cards drawn on each side of the one in view. */
const NEAR_CARDS = 2;

/** Card width that fits `height` with the style strip below. */
const fitCardWidth = (width: number, height: number) =>
  Math.floor(Math.min(width, (height - SWATCH_BOX - STRIP_GAP) / CARD_RATIO));

/** Round preview of a style: its background with an accent dot. */
const Swatch = ({
  index,
  isSelected,
  ring,
  onPress,
}: {
  index: number;
  isSelected: boolean;
  ring: string;
  onPress: () => void;
}) => {
  const look = SHARE_CARD_STYLES[index];
  if (!look) {
    return null;
  }
  const [first, second, ...rest] = look.background;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("recaps_share_card_style", {
        index: String(index + 1),
        total: String(SHARE_CARD_STYLES.length),
      })}
      accessibilityState={{ selected: isSelected }}
      onPress={onPress}
      testID={`recap-share-style-${look.id}`}
      style={{
        width: SWATCH_BOX,
        height: SWATCH_BOX,
        borderRadius: SWATCH_BOX / 2,
        borderWidth: 2,
        borderColor: isSelected ? ring : "transparent",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <View
        style={{
          width: SWATCH,
          height: SWATCH,
          borderRadius: SWATCH / 2,
          overflow: "hidden",
          backgroundColor: first,
          borderWidth: 1,
          borderColor: "rgba(127,127,127,0.25)",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {second !== undefined && (
          <LinearGradient
            colors={[first, second, ...rest]}
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
            }}
          />
        )}
        <View
          style={{
            width: DOT,
            height: DOT,
            borderRadius: DOT / 2,
            backgroundColor: look.accent,
          }}
        />
      </View>
    </Pressable>
  );
};

/**
 * Last slide: the share cards side by side, swiped one at a time, and the
 * styles in a strip below. Share sends the card in view in the picked
 * style. Takes taps, so a tap never moves the story on or closes it.
 */
export const ShareCarousel = ({
  ctx,
  cards,
  choice,
  onChoice,
}: {
  ctx: SlideContext;
  cards: ShareCardItem[];
  choice: ShareChoice;
  onChoice: (choice: ShareChoice) => void;
}) => {
  const haptics = useHaptics();
  const screen = useWindowDimensions();
  const [height, setHeight] = useState(0);
  // Card in view while the list moves, to draw its neighbors in time.
  const [near, setNear] = useState(0);
  const list = useRef<ScrollView>(null);
  const theme = getStoryTheme(ctx.isDark);
  const palette = STORY_PALETTE[theme];
  const look = SHARE_CARD_STYLES[choice.style] ?? SHARE_CARD_STYLES[0];
  const cardWidth = fitCardWidth(
    screen.width - STORY_SCREEN_PADDING * 2,
    height
  );
  const step = cardWidth + CARD_GAP;
  // Centers the card in view; neighbors peek in from the screen edges.
  const inset = (screen.width - cardWidth) / 2;

  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const card = Math.round(event.nativeEvent.contentOffset.x / step);
    if (card !== choice.card) {
      void haptics.selection();
      onChoice({ ...choice, card });
    }
  };

  return (
    <Pressable
      accessible={false}
      style={{ flex: 1, gap: STRIP_GAP }}
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      testID="recap-story-share-card"
    >
      {height > 0 && look && (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={step}
            decelerationRate="fast"
            disableIntervalMomentum
            ref={list}
            // Not `contentOffset`: iOS applies it again on every render,
            // which threw the list back while it moved.
            onLayout={() => {
              list.current?.scrollTo({
                x: step * choice.card,
                animated: false,
              });
              setNear(choice.card);
            }}
            scrollEventThrottle={100}
            onScroll={(event) =>
              setNear(Math.round(event.nativeEvent.contentOffset.x / step))
            }
            onMomentumScrollEnd={onScrollEnd}
            style={{ marginHorizontal: -STORY_SCREEN_PADDING, flexGrow: 0 }}
            contentContainerStyle={{
              paddingHorizontal: inset,
              gap: CARD_GAP,
            }}
            testID="recap-share-cards"
          >
            {cards.map((item, index) => (
              // A Pressable, not a View: a touch that starts on a plain View
              // makes the wrapping Pressable the responder, and the list
              // then never scrolls.
              <Pressable
                key={item.id}
                accessibilityRole="image"
                accessibilityLabel={t("recaps_share_card_position", {
                  index: String(index + 1),
                  total: String(cards.length),
                })}
                testID={`recap-share-card-${item.id}`}
                style={{
                  width: cardWidth,
                  height: Math.round(cardWidth * CARD_RATIO),
                }}
              >
                {/* Only cards near the one in view draw, so 50 cards stay light. */}
                {Math.abs(index - near) <= NEAR_CARDS && (
                  <ShareCardView
                    item={item}
                    look={look}
                    width={cardWidth}
                    ctx={ctx}
                  />
                )}
              </Pressable>
            ))}
          </ScrollView>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -STORY_SCREEN_PADDING, flexGrow: 0 }}
            contentContainerStyle={{
              paddingHorizontal: STORY_SCREEN_PADDING,
              gap: 6,
            }}
            testID="recap-share-styles"
          >
            {SHARE_CARD_STYLES.map((style, index) => (
              <Swatch
                key={style.id}
                index={index}
                isSelected={index === choice.style}
                ring={palette.text}
                onPress={() => {
                  void haptics.selection();
                  onChoice({ ...choice, style: index });
                }}
              />
            ))}
          </ScrollView>
        </>
      )}
    </Pressable>
  );
};
