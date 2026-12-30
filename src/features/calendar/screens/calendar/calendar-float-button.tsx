import React, { useEffect } from "react";
import { Pressable, StyleSheet } from "react-native";
import { GlassView } from "expo-glass-effect";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  interpolate,
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";
import useColors from "@/hooks/use-colors";
import { t } from "@/lib/translation";
import { SHADOW } from "@/constants/shadow";
import { DURATION, getEasing } from "@/constants/motion";
import { HAS_GLASS, IS_ANDROID, RADIUS, SIZE } from "./float-button-metrics";

const BAR_LENGTH = 14;
const BAR_THICKNESS = 2.5;
// Chevron arms are shorter than plus bars.
const ARM_SCALE = 10 / BAR_LENGTH;
// Arm centers sit apart so both arms meet at the chevron tip.
const ARM_OFFSET = (10 * Math.SQRT1_2) / 2;

// Each bar turns 45° counterclockwise: the left arm becomes the horizontal
// bar, the right arm the vertical bar.
const BARS = [
  { offset: -ARM_OFFSET, from: 45, to: 0 },
  { offset: ARM_OFFSET, from: -45, to: -90 },
] as const;

// Motion values follow https://emilkowal.ski/ui/great-animations.
// On-screen morph: Apple-style spring, 500 ms, bounce 0.2.
const MORPH_SPRING = { duration: 500, dampingRatio: 0.8 };
// Color change kept with reduced motion: no movement.
// Press feedback: 0.97 scale, strong ease-out.
const PRESS_SCALE = 0.97;

const styles = StyleSheet.create({
  cross: {
    ...StyleSheet.absoluteFill,
    justifyContent: "center",
    alignItems: "center",
  },
  bar: {
    position: "absolute",
    width: BAR_LENGTH,
    height: BAR_THICKNESS,
    borderRadius: BAR_THICKNESS / 2,
  },
});

const useBarStyle = (
  index: 0 | 1,
  morph: SharedValue<number>,
  color: SharedValue<number>,
  from: string,
  to: string
) =>
  useAnimatedStyle(() => {
    const bar = BARS[index];
    const p = morph.get();
    return {
      backgroundColor: interpolateColor(color.get(), [0, 1], [from, to]),
      transform: [
        { translateX: interpolate(p, [0, 1], [bar.offset, 0]) },
        { rotate: `${interpolate(p, [0, 1], [bar.from, bar.to])}deg` },
        { scaleX: interpolate(p, [0, 1], [ARM_SCALE, 1]) },
      ],
    };
  });

/**
 * Floating button of the calendar. Away from today it is a tertiary chevron
 * that scrolls to the end. At the end it turns into a plus that adds an
 * entry, always primary, also after today has an entry. The color fades
 * fast; the chevron springs into the plus. Home reuses it as its add
 * button with `addLabel` and `addTestID`.
 */
export const CalendarFloatButton = ({
  isAtBottom,
  hasTodayEntry,
  onScrollToBottom,
  onAdd,
  addLabel,
  addTestID = "calendar-add-entry",
  isDialOpen,
}: {
  isAtBottom: boolean;
  hasTodayEntry: boolean;
  onScrollToBottom: () => void;
  onAdd: () => void;
  /** Overrides the "add today's entry" label. */
  addLabel?: string;
  addTestID?: string;
  /** Set when the add button opens the speed dial. Open turns the plus into a close cross. */
  isDialOpen?: boolean;
}) => {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const morphTarget = isAtBottom ? 1 : 0;
  const colorTarget = isAtBottom ? 1 : 0;
  const isReducedMotion = useReducedMotion();
  const morph = useSharedValue(morphTarget);
  const color = useSharedValue(colorTarget);
  const pressed = useSharedValue(0);
  const dial = useSharedValue(isDialOpen ? 1 : 0);

  useEffect(() => {
    dial.set(
      withTiming(isDialOpen ? 1 : 0, {
        duration: DURATION.base,
        easing: getEasing("move"),
      })
    );
  }, [isDialOpen, dial]);

  const crossStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${dial.get() * 45}deg` }],
  }));

  // Reduced motion: chevron and plus swap without the spring.
  useEffect(() => {
    morph.set(withSpring(morphTarget, MORPH_SPRING));
  }, [morphTarget, morph]);

  useEffect(() => {
    color.set(
      withTiming(colorTarget, {
        duration: DURATION.fast,
        easing: getEasing("standard"),
        // oxlint-disable-next-line pixy-standards/no-reduce-motion-never -- color fade, nothing moves
        reduceMotion: ReduceMotion.Never,
      })
    );
  }, [colorTarget, color]);

  const setPressed = (value: 0 | 1) =>
    pressed.set(
      withTiming(value, {
        duration: DURATION.press,
        easing: getEasing("out"),
        // oxlint-disable-next-line pixy-standards/no-reduce-motion-never -- press feedback; reduced motion dims it instead
        reduceMotion: ReduceMotion.Never,
      })
    );

  // Glass and ripple bring their own press response. Elsewhere reduced
  // motion dims instead of scaling.
  const ownsPress = !HAS_GLASS && !IS_ANDROID;
  const backgroundStyle = useAnimatedStyle(() => ({
    backgroundColor: HAS_GLASS
      ? "transparent"
      : interpolateColor(
          color.get(),
          [0, 1],
          [colors.tertiaryButtonBackground, colors.primaryButtonBackground]
        ),
    opacity: ownsPress && isReducedMotion ? 1 - pressed.get() * 0.3 : 1,
    transform: [
      {
        scale:
          !ownsPress || isReducedMotion
            ? 1
            : interpolate(pressed.get(), [0, 1], [1, PRESS_SCALE]),
      },
    ],
  }));
  const firstBar = useBarStyle(
    0,
    morph,
    color,
    colors.tertiaryButtonText,
    colors.primaryButtonText
  );
  const secondBar = useBarStyle(
    1,
    morph,
    color,
    colors.tertiaryButtonText,
    colors.primaryButtonText
  );

  let accessibilityLabel = t("back_to_today");
  if (isAtBottom && isDialOpen) {
    accessibilityLabel = t("close");
  } else if (isAtBottom) {
    accessibilityLabel =
      addLabel ??
      t(hasTodayEntry ? "add_today_another_entry" : "add_today_entry");
  }

  return (
    <Pressable
      testID={isAtBottom ? addTestID : "scroll-to-bottom"}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={
        isAtBottom && isDialOpen !== undefined
          ? { expanded: isDialOpen }
          : undefined
      }
      onPress={isAtBottom ? onAdd : onScrollToBottom}
      onPressIn={() => setPressed(1)}
      onPressOut={() => setPressed(0)}
      android_ripple={{ color: "rgba(255, 255, 255, 0.24)", foreground: true }}
      style={{
        position: "absolute",
        bottom: 20 + insets.bottom,
        right: 20,
        zIndex: 100,
        width: SIZE,
        height: SIZE,
        borderRadius: RADIUS,
        // Android: background and shadow sit on the pressable, which clips
        // the ripple to the rounded button.
        ...(IS_ANDROID && {
          backgroundColor: colors.tertiaryButtonBackground,
          boxShadow: SHADOW.float,
          overflow: "hidden",
        }),
      }}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: RADIUS,
            justifyContent: "center",
            alignItems: "center",
          },
          !HAS_GLASS &&
            !IS_ANDROID && {
              boxShadow: SHADOW.float,
            },
          backgroundStyle,
        ]}
      >
        {HAS_GLASS && (
          <GlassView
            isInteractive
            tintColor={isAtBottom ? colors.primaryButtonBackground : undefined}
            style={[StyleSheet.absoluteFill, { borderRadius: RADIUS }]}
          />
        )}
        <Animated.View style={[styles.cross, crossStyle]}>
          <Animated.View style={[styles.bar, firstBar]} />
          <Animated.View style={[styles.bar, secondBar]} />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
};
