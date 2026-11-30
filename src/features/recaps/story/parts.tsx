import dayjs from "dayjs";
import { Image } from "expo-image";
import { Text, View } from "react-native";
import { useEffect } from "react";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import type { ImageStyle, StyleProp, TextStyle, ViewStyle } from "react-native";
import type { AnimatedStyle } from "react-native-reanimated";
import { TextReveal } from "@/components/text-reveal";
import { RADIUS } from "@/constants/radius";
import { getAverageMood } from "@/features/logs";
import { getPhotoFile } from "@/features/photos";
import type { Tag } from "@/features/tags";
import useColors from "@/hooks/use-colors";
import { useWeekLocale } from "@/hooks/use-week-locale";
import { useSettings } from "@/state/settings";
import type { LogPhoto } from "@/types";
import { addDays, daysBetween } from "../days";
import type { DateKey, Period, RecapDay } from "../types";
import {
  chipInset,
  glassEdge,
  glassFill,
  STORY_CARD_PADDING,
  STORY_MAX_FONT_SCALE,
  STORY_PALETTE,
  STORY_TITLE_GAP,
  STORY_TYPE,
  TITLE_DELAY_MS,
} from "./theme";
import type { StoryTheme } from "./theme";

type TypeRole = keyof typeof STORY_TYPE;

/** Story text in one of the fixed roles and the slide's palette. */
export const StoryText = ({
  kind,
  theme,
  tone = "text",
  style,
  children,
  numberOfLines,
  testID,
}: {
  kind: TypeRole;
  theme: StoryTheme;
  tone?: "text" | "muted" | "accent";
  style?: TextStyle;
  children: React.ReactNode;
  numberOfLines?: number;
  testID?: string;
}) => (
  <Text
    maxFontSizeMultiplier={STORY_MAX_FONT_SCALE}
    numberOfLines={numberOfLines}
    accessibilityRole={kind === "title" ? "header" : undefined}
    testID={testID}
    style={[
      STORY_TYPE[kind],
      kind === "eyebrow" && { textTransform: "uppercase" },
      { color: STORY_PALETTE[theme][tone] },
      style,
    ]}
  >
    {children}
  </Text>
);

/**
 * Title at the top of a slide. It writes itself like the intro headline.
 * `lead`: a big number above it, shown at once.
 */
export const SlideHeader = ({
  theme,
  title,
  lead,
}: {
  theme: StoryTheme;
  title: string;
  lead?: React.ReactNode;
}) => (
  <View>
    {lead}
    <TextReveal
      accessibilityRole="header"
      delay={TITLE_DELAY_MS}
      style={[STORY_TYPE.title, { color: STORY_PALETTE[theme].text }]}
    >
      {title}
    </TextReveal>
  </View>
);

/**
 * Slide content below the title, straight on the sky. Its padding hangs
 * out into the screen margin, so content lines up with the title.
 */
export const SlideCard = ({
  style,
  children,
}: {
  style?: ViewStyle;
  children: React.ReactNode;
}) => (
  <View
    style={[
      {
        marginTop: STORY_TITLE_GAP - STORY_CARD_PADDING,
        marginHorizontal: -STORY_CARD_PADDING,
        marginBottom: -STORY_CARD_PADDING,
        padding: STORY_CARD_PADDING,
      },
      style,
    ]}
  >
    {children}
  </View>
);

const SHADES = {
  background: (color: string) => color,
  glass: glassFill,
  glassEdge,
};

/**
 * Mood color per day: the rounded mean rating, as in the calendar.
 * `glass` and `glassEdge`: see-through fill and light outline on the sky.
 */
export const useDayColors = (
  days: RecapDay[],
  shade: keyof typeof SHADES = "background"
) => {
  const colors = useColors();
  const { settings } = useSettings();
  const scale = colors.scales[settings.scaleType];
  const map = new Map<DateKey, string>();
  for (const day of days) {
    const rating = getAverageMood(day.items);
    if (rating) {
      map.set(day.date, SHADES[shade](scale[rating].background));
    }
  }
  return map;
};

/** Soft rise for content that builds up: eased, never a spring. */
const REVEAL_MS = 600;
const REVEAL_EASING = Easing.out(Easing.cubic);

/**
 * Block of slide content that fades in and rises a little at `at`
 * milliseconds after the slide opens. Slides build top to bottom, left to
 * right, after the title.
 */
export const Reveal = ({
  at,
  style,
  children,
}: {
  at: number;
  style?: ViewStyle;
  children: React.ReactNode;
}) => (
  <Animated.View
    entering={FadeInDown.delay(at).duration(REVEAL_MS).easing(REVEAL_EASING)}
    style={style}
  >
    {children}
  </Animated.View>
);

/**
 * Secondary slide text that writes itself word by word from `at`, like the
 * title. Words keep the view count low on long lines.
 */
export const RevealText = ({
  text,
  at,
  kind,
  theme,
  tone = "text",
  style,
}: {
  text: string;
  at: number;
  kind: TypeRole;
  theme: StoryTheme;
  tone?: "text" | "muted" | "accent";
  style?: TextStyle;
}) => (
  <TextReveal
    by="word"
    delay={at}
    style={[STORY_TYPE[kind], { color: STORY_PALETTE[theme][tone] }, style]}
  >
    {text}
  </TextReveal>
);

/**
 * Bar on a see-through track that fills to `share` (0 to 1) from `at`
 * milliseconds after the slide opens.
 */
export const RevealBar = ({
  share,
  color,
  theme,
  at,
}: {
  share: number;
  color: string | undefined;
  theme: StoryTheme;
  at: number;
}) => {
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(
      withDelay(at, withTiming(share, { duration: 900, easing: REVEAL_EASING }))
    );
  }, [fill, at, share]);
  const fillStyle = useAnimatedStyle(() => ({
    width: `${fill.get() * 100}%`,
  }));
  const palette = STORY_PALETTE[theme];
  return (
    <Animated.View
      // The track shows with its row, just before the bar fills.
      entering={FadeIn.delay(Math.max(0, at - 150)).duration(400)}
      style={{
        height: 14,
        borderRadius: RADIUS.full,
        backgroundColor: palette.glass,
        borderWidth: 1,
        borderColor: palette.glassBorder,
        overflow: "hidden",
      }}
    >
      <Animated.View
        style={[
          {
            height: "100%",
            borderRadius: RADIUS.full,
            backgroundColor: color && glassFill(color),
            borderWidth: 1,
            borderColor: color && glassEdge(color),
          },
          fillStyle,
        ]}
      />
    </Animated.View>
  );
};

/** Square day pixel: mood color, or the empty color without a check-in. */
export const Pixel = ({
  size,
  color,
  outline,
  style,
}: {
  size: number;
  color: string;
  /** 1 pt outline, for pixels on a colored surface like the sky. */
  outline?: string;
  style?: ViewStyle;
}) => (
  <View
    style={[
      {
        width: size,
        height: size,
        borderRadius: Math.max(3, size * 0.22),
        borderCurve: "continuous",
        backgroundColor: color,
      },
      outline !== undefined && { borderWidth: 1, borderColor: outline },
      style,
    ]}
  />
);

/** Space between a pixel and its highlight ring. */
const RING_GAP = 3;

/** Thin bright ring just outside one pixel. */
const HighlightRing = ({ size, color }: { size: number; color: string }) => (
  <View
    pointerEvents="none"
    testID="month-grid-highlight"
    style={{
      position: "absolute",
      top: -RING_GAP,
      left: -RING_GAP,
      width: size + RING_GAP * 2,
      height: size + RING_GAP * 2,
      borderRadius: Math.max(3, size * 0.22) + RING_GAP,
      borderCurve: "continuous",
      borderWidth: 1.5,
      borderColor: color,
    }}
  />
);

/** Leading empty cells before day 1 for the user's week start. */
export const useMonthLead = (start: DateKey) => {
  const weekLocale = useWeekLocale();
  const weekStart = dayjs(start).locale(weekLocale).startOf("week");
  return daysBetween(weekStart.format("YYYY-MM-DD"), start);
};

/** Fade of one grid cell, `offset` after the grid's `revealAt`. */
const revealEntering = (revealAt: number | undefined, offset: number) =>
  revealAt === undefined
    ? undefined
    : FadeIn.delay(revealAt + offset).duration(350);

/**
 * Month as a 7-column calendar of pixels. `render` can replace a day's
 * pixel, for example with a photo. `isWeekColumns` turns it: one column
 * per week, 7 rows, for periods longer than a month.
 */
export const MonthGrid = ({
  period,
  dayColors,
  size,
  gap = 4,
  empty,
  render,
  weekdayColor,
  dayOutlines,
  emptyOutline,
  revealAt,
  revealStepMs = 30,
  highlight,
  isWeekColumns = false,
}: {
  period: Period;
  isWeekColumns?: boolean;
  /** Day with a thin bright ring around its pixel, like today. */
  highlight?: { date: DateKey; color: string };
  dayColors: ReadonlyMap<DateKey, string>;
  /** Outline per day with a check-in, from `useDayColors(days, "border")`. */
  dayOutlines?: ReadonlyMap<DateKey, string>;
  /** Outline of days without a check-in, for `glass` pixels on the sky. */
  emptyOutline?: string;
  /** Days fade in one after another from here, in milliseconds. */
  revealAt?: number;
  /** Time between two days of the reveal. */
  revealStepMs?: number;
  size: number;
  gap?: number;
  empty: string;
  render?: (date: DateKey) => React.ReactNode | null;
  /**
   * Shows weekday initials above the grid in this color. With `revealAt`,
   * each fades in with the first day below it.
   */
  weekdayColor?: string;
}) => {
  const lead = useMonthLead(period.start);
  const count = daysBetween(period.start, period.end) + 1;
  // Lead cells are the days before the 1st, so every cell has a date key.
  const cells = Array.from({ length: lead + count }, (_, index) =>
    addDays(period.start, index - lead)
  );
  return (
    <View
      style={{
        flexDirection: isWeekColumns ? "column" : "row",
        flexWrap: "wrap",
        [isWeekColumns ? "height" : "width"]: size * 7 + gap * 6,
        gap,
      }}
    >
      {weekdayColor !== undefined &&
        !isWeekColumns &&
        cells.slice(0, 7).map((date, column) => (
          <Animated.View
            key={`weekday-${date}`}
            entering={revealEntering(revealAt, column * revealStepMs)}
          >
            <Text
              maxFontSizeMultiplier={STORY_MAX_FONT_SCALE}
              accessible={false}
              style={{
                width: size,
                textAlign: "center",
                fontSize: 12,
                fontWeight: "600",
                color: weekdayColor,
              }}
            >
              {dayjs(date).format("dd").slice(0, 1)}
            </Text>
          </Animated.View>
        ))}
      {cells.map((date) =>
        date < period.start ? (
          <View key={date} style={{ width: size, height: size }} />
        ) : (
          <Animated.View
            key={date}
            entering={revealEntering(
              revealAt,
              daysBetween(period.start, date) * revealStepMs
            )}
          >
            {render?.(date) ?? (
              <Pixel
                size={size}
                color={dayColors.get(date) ?? empty}
                outline={dayOutlines?.get(date) ?? emptyOutline}
              />
            )}
            {highlight?.date === date && (
              <HighlightRing size={size} color={highlight.color} />
            )}
          </Animated.View>
        )
      )}
    </View>
  );
};

/** Tag color dot: round, as on the app's tag chips. */
export const TagDot = ({ tag, size = 8 }: { tag: Tag; size?: number }) => {
  const colors = useColors();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: RADIUS.full,
        backgroundColor: colors.tags[tag.color]?.dot,
      }}
    />
  );
};

/** Tag dot plus name on one line. */
export const TagLabel = ({
  tag,
  theme,
  kind = "label",
}: {
  tag: Tag;
  theme: StoryTheme;
  kind?: TypeRole;
}) => (
  <View
    style={{
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      flexShrink: 1,
    }}
  >
    <TagDot tag={tag} />
    <StoryText
      kind={kind}
      theme={theme}
      numberOfLines={1}
      style={{ flexShrink: 1 }}
    >
      {tag.title}
    </StoryText>
  </View>
);

/**
 * Emotion, tag, or person on the sky: marker and name on a glass pill, the
 * shape of the app's tag and person chips. `trailing` follows the name, for
 * example a count. `isSmall` for busy slides. `isPerson` tucks the avatar
 * into the round end.
 */
export const GlassChip = ({
  theme,
  marker,
  label,
  trailing,
  isSmall = false,
  isPerson = false,
  contentStyle,
}: {
  theme: StoryTheme;
  marker: React.ReactNode;
  label: string;
  trailing?: React.ReactNode;
  isSmall?: boolean;
  isPerson?: boolean;
  /**
   * Style of marker, label, and trailing together, for example an opacity
   * that hides them while the chip keeps its shape and size.
   */
  contentStyle?: StyleProp<AnimatedStyle<ViewStyle>>;
}) => {
  const palette = STORY_PALETTE[theme];
  const content = (
    <>
      {marker}
      <StoryText
        kind="label"
        theme={theme}
        numberOfLines={1}
        style={isSmall ? { fontSize: 13, lineHeight: 17 } : undefined}
      >
        {label}
      </StoryText>
      {trailing}
    </>
  );
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: isSmall ? 6 : 8,
        paddingHorizontal: isSmall ? 10 : 14,
        paddingLeft: chipInset(isSmall, isPerson),
        paddingVertical: isSmall ? 5 : 8,
        borderRadius: RADIUS.full,
        borderWidth: 1,
        borderColor: palette.chipBorder,
        backgroundColor: palette.glass,
      }}
    >
      {contentStyle === undefined ? (
        content
      ) : (
        <Animated.View
          style={[
            {
              flexDirection: "row",
              alignItems: "center",
              gap: isSmall ? 6 : 8,
              flexShrink: 1,
            },
            contentStyle,
          ]}
        >
          {content}
        </Animated.View>
      )}
    </View>
  );
};

/** Photo file of an entry, cropped to fill. Never decorative: has a label. */
export const StoryImage = ({
  photo,
  style,
  label,
}: {
  photo: LogPhoto;
  style?: ImageStyle;
  label?: string;
}) => (
  <Image
    source={{ uri: getPhotoFile(photo).uri }}
    recyclingKey={photo.id}
    contentFit="cover"
    accessibilityLabel={label}
    accessible={label !== undefined}
    style={[{ borderRadius: RADIUS.md, backgroundColor: "#1C1C1E" }, style]}
  />
);
