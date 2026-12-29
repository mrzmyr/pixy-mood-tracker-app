import Star from "lucide-react-native/icons/star";
import { useWindowDimensions, View } from "react-native";
import Animated, {
  scrollTo,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
} from "react-native-reanimated";
import { Copy, Label } from "@/components/typography";
import { RADIUS } from "@/constants/radius";
import { SPACE } from "@/constants/space";
import useColors from "@/hooks/use-colors";
import { REVIEW_QUOTES } from "../reviews";
import type { StoreReviewQuote } from "../reviews";

/** Amber of App Store stars, the same in light and dark mode. */
export const REVIEW_STAR_COLOR = "#FBBF24";

const CARD_WIDTH_SHARE = 0.74;
/** Drift in points per second: one card passes in about 15 seconds. */
const DRIFT_SPEED = 20;
/** Below this fling speed a released drag has no momentum phase. */
const MIN_FLING_VELOCITY = 0.05;

const QuoteCard = ({
  quote,
  width,
}: {
  quote: StoreReviewQuote;
  width: number;
}) => {
  const colors = useColors();

  return (
    <View
      accessible
      style={{
        width,
        padding: SPACE.lg,
        gap: SPACE.sm,
        borderRadius: RADIUS.lg,
        backgroundColor: colors.onboardingControlBackground,
      }}
    >
      <View style={{ flexDirection: "row", gap: 2 }}>
        {[0, 1, 2, 3, 4].map((index) => (
          <Star
            key={index}
            width={14}
            height={14}
            color={REVIEW_STAR_COLOR}
            fill={REVIEW_STAR_COLOR}
          />
        ))}
      </View>
      <Label
        size={14}
        strong
        numberOfLines={1}
        style={{ color: colors.onboardingTitle }}
      >
        {quote.title}
      </Label>
      <Copy size={14} style={{ color: colors.onboardingBody }}>
        {quote.body}
      </Copy>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          gap: SPACE.sm,
          marginTop: "auto",
        }}
      >
        <Label
          size={13}
          numberOfLines={1}
          style={{ color: colors.onboardingBody, flexShrink: 1 }}
        >
          {quote.author}
        </Label>
        <Label size={13} style={{ color: colors.onboardingBody }}>
          App Store
        </Label>
      </View>
    </View>
  );
};

/**
 * Store review quotes drifting slowly to the left in an endless loop. A
 * drag pauses the drift; it goes on from where the user let go. Reduced
 * motion: a still, swipeable row.
 */
export const ReviewMarquee = () => {
  const { width } = useWindowDimensions();
  const isReducedMotion = useReducedMotion();
  const cardWidth = Math.round(width * CARD_WIDTH_SHARE);
  // Two copies of the quotes: one copy further on, the row looks the same.
  const loopWidth = REVIEW_QUOTES.length * (cardWidth + SPACE.md);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const position = useSharedValue(0);
  const isHeld = useSharedValue(false);

  useFrameCallback(({ timeSincePreviousFrame }) => {
    if (timeSincePreviousFrame === null || isHeld.get()) {
      return;
    }
    const next =
      (position.get() + (DRIFT_SPEED * timeSincePreviousFrame) / 1000) %
      loopWidth;
    position.set(next);
    scrollTo(scrollRef, next, 0, false);
  }, !isReducedMotion);

  const release = (x: number) => {
    "worklet";
    position.set(x % loopWidth);
    isHeld.set(false);
  };

  const onScroll = useAnimatedScrollHandler({
    onBeginDrag: () => {
      isHeld.set(true);
    },
    onEndDrag: (event) => {
      if (Math.abs(event.velocity?.x ?? 0) < MIN_FLING_VELOCITY) {
        release(event.contentOffset.x);
      }
    },
    onMomentumBegin: () => {
      isHeld.set(true);
    },
    onMomentumEnd: (event) => {
      release(event.contentOffset.x);
    },
  });

  return (
    <Animated.ScrollView
      ref={scrollRef}
      horizontal
      // Height of the tallest card, not of the screen.
      style={{ flexGrow: 0 }}
      showsHorizontalScrollIndicator={false}
      onScroll={onScroll}
      contentContainerStyle={{ paddingHorizontal: SPACE.xxl, gap: SPACE.md }}
      testID="whats-new-reviews"
    >
      {REVIEW_QUOTES.map((quote) => (
        <QuoteCard key={quote.author} quote={quote} width={cardWidth} />
      ))}
      {/* Loop copy: screen readers read each quote once. */}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flexDirection: "row", gap: SPACE.md }}
      >
        {REVIEW_QUOTES.map((quote) => (
          <QuoteCard key={quote.author} quote={quote} width={cardWidth} />
        ))}
      </View>
    </Animated.ScrollView>
  );
};
