import { ThemeProvider, useLocalSearchParams, useRouter } from "expo-router";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import * as StoreReview from "expo-store-review";
import Star from "lucide-react-native/icons/star";
import X from "lucide-react-native/icons/x";
import { useEffect, useEffectEvent, useState } from "react";
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Button from "@/components/button";
import LinkButton from "@/components/link-button";
import { SFIcon } from "@/components/sf-icon";
import { Copy, Heading, Label } from "@/components/typography";
import { DURATION, getEasing } from "@/constants/motion";
import { RADIUS } from "@/constants/radius";
import { SPACE } from "@/constants/space";
import { createStructuredError } from "@/lib/errors";
import { reportError } from "@/lib/report-error";
import { t } from "@/lib/translation";
import { useAnalytics } from "@/state/analytics";
import { useSettings } from "@/state/settings";
import { getNavigationTheme } from "@/shell/navigation-theme";
import pkg from "../../../../package.json";
import {
  CHANGELOG_FEED_URL,
  REVIEW_RATED_ACTION,
  parseChangelogFeed,
} from "../changelog";
import type { ChangelogPost } from "../changelog";
import { REVIEW_QUOTES } from "../reviews";
import { getPendingWhatsNew } from "../use-whats-new-launch";

/**
 * Fixed colors: the screen is a dark canvas in light and dark mode, like a
 * stage for the news. The mint glow is the Pixy marketing accent.
 */
const PALETTE = {
  background: "#0A0A0A",
  text: "#FFFFFF",
  muted: "#A3A3A3",
  accent: "#34D399",
  star: "#FBBF24",
  card: "rgba(255,255,255,0.08)",
  cardBorder: "rgba(255,255,255,0.10)",
  glow: ["rgba(52,211,153,0)", "rgba(52,211,153,0.22)"],
} as const;

// Dark app colors below the screen, so `Button type="contrast"` is white.
const DARK_THEME = getNavigationTheme("dark");

const STAR_SIZE = 28;
const LAUREL_SIZE = 44;
const CARD_WIDTH_SHARE = 0.74;
const DEFAULT_IMAGE_RATIO = 16 / 9;

type Step = "news" | "review";

const reportRateError = (cause: unknown) => {
  reportError(
    createStructuredError({
      status: "whats_new_rate_failed",
      message: "Store review could not be opened",
      why: `expo-store-review or Linking failed: ${cause instanceof Error ? cause.message : String(cause)}`,
      fix: "Rate Pixy from Settings instead",
    })
  );
};

const openWriteReview = async () => {
  const storeUrl = StoreReview.storeUrl();
  if (storeUrl === null) {
    return;
  }
  // App Store opens the review form; Google Play has no such link.
  await Linking.openURL(
    Platform.OS === "ios" ? `${storeUrl}?action=write-review` : storeUrl
  );
};

const NewsStep = ({ post }: { post: ChangelogPost }) => {
  const [imageRatio, setImageRatio] = useState(DEFAULT_IMAGE_RATIO);

  return (
    <ScrollView
      contentContainerStyle={{
        paddingHorizontal: SPACE.xxl,
        paddingBottom: SPACE.xxl,
        gap: SPACE.lg,
      }}
    >
      <Label size={14} strong style={{ color: PALETTE.accent }}>
        {t("whats_new_eyebrow")}
      </Label>
      <Heading size={32} accessibilityRole="header">
        {post.title}
      </Heading>
      {post.imageUrl !== null && (
        <Image
          source={{ uri: post.imageUrl }}
          accessibilityLabel={post.imageAlt ?? undefined}
          contentFit="cover"
          onLoad={({ source }) => {
            if (source.width > 0 && source.height > 0) {
              setImageRatio(source.width / source.height);
            }
          }}
          style={{
            width: "100%",
            aspectRatio: imageRatio,
            borderRadius: RADIUS.lg,
            backgroundColor: PALETTE.card,
          }}
        />
      )}
      {post.blocks.map((block) => (
        <Copy key={block.text} size={16} style={{ color: PALETTE.muted }}>
          {block.isListItem ? `•  ${block.text}` : block.text}
        </Copy>
      ))}
    </ScrollView>
  );
};

const ReviewStep = () => {
  const { width } = useWindowDimensions();
  const cardWidth = Math.round(width * CARD_WIDTH_SHARE);

  return (
    <ScrollView
      contentContainerStyle={{
        flexGrow: 1,
        justifyContent: "center",
        gap: SPACE.xxl,
      }}
    >
      <View
        style={{
          alignItems: "center",
          gap: SPACE.md,
          paddingHorizontal: SPACE.xxl,
        }}
      >
        <View
          style={{ flexDirection: "row", alignItems: "center", gap: SPACE.sm }}
          accessible
          accessibilityLabel={t("whats_new_review_stars_label")}
        >
          <SFIcon
            name="laurel.leading"
            color={PALETTE.text}
            size={LAUREL_SIZE}
            fallback={<View />}
          />
          <View style={{ flexDirection: "row", gap: SPACE.xs }}>
            {[0, 1, 2, 3, 4].map((index) => (
              <Star
                key={index}
                width={STAR_SIZE}
                height={STAR_SIZE}
                color={PALETTE.star}
                fill={PALETTE.star}
              />
            ))}
          </View>
          <SFIcon
            name="laurel.trailing"
            color={PALETTE.text}
            size={LAUREL_SIZE}
            fallback={<View />}
          />
        </View>
        <Heading size={32} accessibilityRole="header">
          {t("whats_new_review_title")}
        </Heading>
        <Copy size={16} style={{ color: PALETTE.muted, textAlign: "center" }}>
          {t("whats_new_review_body")}
        </Copy>
      </View>
      <ScrollView
        horizontal
        // Height of the tallest card, not of the screen.
        style={{ flexGrow: 0 }}
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={cardWidth + SPACE.md}
        contentContainerStyle={{ paddingHorizontal: SPACE.xxl, gap: SPACE.md }}
        testID="whats-new-reviews"
      >
        {REVIEW_QUOTES.map((quote) => (
          <View
            key={quote.author}
            accessible
            style={{
              width: cardWidth,
              padding: SPACE.lg,
              gap: SPACE.sm,
              borderRadius: RADIUS.lg,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: PALETTE.cardBorder,
              backgroundColor: PALETTE.card,
            }}
          >
            <View style={{ flexDirection: "row", gap: 2 }}>
              {[0, 1, 2, 3, 4].map((index) => (
                <Star
                  key={index}
                  width={14}
                  height={14}
                  color={PALETTE.star}
                  fill={PALETTE.star}
                />
              ))}
            </View>
            <Label size={14} strong numberOfLines={1}>
              {quote.title}
            </Label>
            <Copy size={14} style={{ color: PALETTE.muted }}>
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
                style={{ color: PALETTE.muted, flexShrink: 1 }}
              >
                {quote.author}
              </Label>
              <Label size={13} style={{ color: PALETTE.muted }}>
                App Store
              </Label>
            </View>
          </View>
        ))}
      </ScrollView>
    </ScrollView>
  );
};

/** Rate Pixy, then Write a Review after the first tap; feedback link below. */
const ReviewActions = ({
  hasRated,
  onRate,
  onWriteReview,
  onFeedback,
}: {
  hasRated: boolean;
  onRate: () => void;
  onWriteReview: () => void;
  onFeedback: () => void;
}) => (
  <>
    {hasRated ? (
      <Button
        type="contrast"
        testID="whats-new-write-review"
        onPress={onWriteReview}
      >
        {t("whats_new_review_write")}
      </Button>
    ) : (
      <Button type="contrast" testID="whats-new-rate" onPress={onRate}>
        {t("whats_new_review_rate")}
      </Button>
    )}
    <LinkButton
      type="secondary"
      testID="whats-new-feedback"
      onPress={onFeedback}
    >
      {t("whats_new_review_feedback")}
    </LinkButton>
  </>
);

/**
 * What's New route (`/whats-new`). Step 1 shows the FeatureOS post that
 * `useWhatsNewLaunch` picked. Step 2 asks for a store rating with quotes of
 * public reviews, unless the user rated from here in the last year. Without
 * a post (deep link), it opens on step 2.
 *
 * Rate Pixy requests the system prompt; then the button turns into Write a
 * Review, which opens the store page. The OS may hide the prompt, so that
 * second tap always works.
 */
export const WhatsNewScreen = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const analytics = useAnalytics();
  const { setSettings } = useSettings();
  const { preview } = useLocalSearchParams<{ preview?: string }>();
  const pending = getPendingWhatsNew();
  const isPreview = pending === null && preview === "latest";
  const [previewPost, setPreviewPost] = useState<ChangelogPost | null>(null);
  const post = pending?.post ?? previewPost;
  const hasReviewStep = pending?.hasReviewStep ?? true;
  const [step, setStep] = useState<Step>(
    pending !== null || isPreview ? "news" : "review"
  );

  useEffect(() => {
    if (!isPreview) {
      return;
    }
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(CHANGELOG_FEED_URL, {
          signal: controller.signal,
        });
        const [newest] = parseChangelogFeed(await response.text()).sort(
          (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)
        );
        if (newest) {
          setPreviewPost(newest);
        } else {
          setStep("review");
        }
      } catch {
        if (!controller.signal.aborted) {
          setStep("review");
        }
      }
    })();
    return () => {
      controller.abort();
    };
  }, [isPreview]);
  const [hasRated, setHasRated] = useState(false);

  const trackOpened = useEffectEvent(() => {
    analytics.track("whats_new:screen_opened", {
      has_post: post !== null,
      has_review_step: hasReviewStep,
    });
  });
  const trackClosed = useEffectEvent(() => {
    analytics.track("whats_new:screen_closed", {
      step,
      has_rated: hasRated,
    });
  });
  useEffect(() => {
    trackOpened();
    // Unmount covers the close button and the sheet swipe.
    return () => trackClosed();
  }, []);

  const close = () => router.back();

  const rate = async () => {
    analytics.track("whats_new:rate_tapped");
    const ratedAt = new Date().toISOString();
    // The system prompt counts toward the automatic prompt's yearly limit.
    setSettings((current) => ({
      ...current,
      actionsDone: [
        ...current.actionsDone.filter(
          (action) => action.title !== REVIEW_RATED_ACTION
        ),
        { title: REVIEW_RATED_ACTION, date: ratedAt },
      ],
      storeReviewPromptDates: [...current.storeReviewPromptDates, ratedAt],
      storeReviewPromptedAppVersion: pkg.version,
    }));
    setHasRated(true);
    try {
      await ((await StoreReview.isAvailableAsync())
        ? StoreReview.requestReview()
        : openWriteReview());
    } catch (error) {
      reportRateError(error);
    }
  };

  const writeReview = async () => {
    analytics.track("whats_new:write_review_tapped");
    try {
      await openWriteReview();
    } catch (error) {
      reportRateError(error);
    }
  };

  const isNews = step === "news" && post !== null;
  // Preview link: the feed is still loading.
  const isLoading = step === "news" && post === null;

  return (
    <ThemeProvider value={DARK_THEME}>
      <View
        testID="whats-new-screen"
        style={{ flex: 1, backgroundColor: PALETTE.background }}
      >
        <LinearGradient
          colors={PALETTE.glow}
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: "55%",
          }}
        />
        <View
          style={{
            flexDirection: "row",
            justifyContent: "flex-end",
            padding: SPACE.lg,
            paddingTop: Platform.OS === "ios" ? SPACE.lg : insets.top,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("close")}
            hitSlop={SPACE.sm}
            onPress={close}
            testID="whats-new-close"
            style={({ pressed }) => ({
              width: 32,
              height: 32,
              borderRadius: RADIUS.full,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: PALETTE.card,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <X width={18} height={18} color={PALETTE.muted} />
          </Pressable>
        </View>
        <Animated.View
          key={step}
          entering={FadeIn.duration(DURATION.slow).easing(getEasing("out"))}
          style={{ flex: 1 }}
        >
          {isNews && <NewsStep post={post} />}
          {!isNews && !isLoading && <ReviewStep />}
        </Animated.View>
        <View
          style={{
            paddingHorizontal: SPACE.xxl,
            paddingTop: SPACE.lg,
            paddingBottom: insets.bottom + SPACE.lg,
            gap: SPACE.md,
          }}
        >
          {isNews && (
            <Button
              type="contrast"
              testID="whats-new-continue"
              onPress={() => (hasReviewStep ? setStep("review") : close())}
            >
              {t(hasReviewStep ? "whats_new_continue" : "done")}
            </Button>
          )}
          {!isNews && !isLoading && (
            <ReviewActions
              hasRated={hasRated}
              onRate={rate}
              onWriteReview={writeReview}
              onFeedback={() => {
                analytics.track("whats_new:feedback_tapped");
                router.push({
                  pathname: "/feedback",
                  params: { type: "other" },
                });
              }}
            />
          )}
        </View>
      </View>
    </ThemeProvider>
  );
};
