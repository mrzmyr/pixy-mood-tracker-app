import { useEffect } from "react";
import { useColorScheme, useWindowDimensions, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
} from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import useColors from "@/hooks/use-colors";

/** Area at the screen bottom that the glow can reach: the controls and a little above. */
const HEIGHT = 170;
/** Radius a blob is drawn at. It scales up with the voice. */
const BASE_RADIUS = 90;
const LOUD_RADIUS = 120;
/** Blobs are wider than high, so a low glow still spans the screen. */
const STRETCH = 1.7;
/** Blob centers sit this far above the screen bottom. */
const CENTER_OFFSET = 26;
// Time for the glow to follow the voice level. Slow, so it swells when
// speech starts and sinks after it ends, never flickers with single words.
const RISE_MS = 700;
const FALL_MS = 1100;
// iOS systemPurple and systemPink (dark variants), next to the tint.
const PURPLE = "#bf5af2";
const PINK = "#ff375f";

const Blob = ({
  index,
  color,
  time,
  glow,
  width,
  strength,
}: {
  index: number;
  color: string;
  time: SharedValue<number>;
  glow: SharedValue<number>;
  width: number;
  strength: number;
}) => {
  const style = useAnimatedStyle(() => {
    const now = time.get();
    const amount = glow.get();
    const x = width * (0.5 + 0.34 * Math.sin(now / 1700 + index * 2.1));
    const y = HEIGHT - CENTER_OFFSET - 14 * Math.sin(now / 1300 + index);
    const radius = BASE_RADIUS + amount * (LOUD_RADIUS - BASE_RADIUS);
    return {
      opacity: (0.06 + 0.4 * amount) * strength,
      transform: [
        { translateX: x - BASE_RADIUS },
        { translateY: y - BASE_RADIUS },
        { scaleX: (radius / BASE_RADIUS) * STRETCH },
        { scaleY: radius / BASE_RADIUS },
      ],
    };
  });
  const id = `voice-glow-${index}`;
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left: 0,
          top: 0,
          width: BASE_RADIUS * 2,
          height: BASE_RADIUS * 2,
        },
        style,
      ]}
    >
      <Svg width={BASE_RADIUS * 2} height={BASE_RADIUS * 2}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="0.45" stopColor={color} stopOpacity={0.4} />
            <Stop offset="0.75" stopColor={color} stopOpacity={0.1} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect
          width={BASE_RADIUS * 2}
          height={BASE_RADIUS * 2}
          fill={`url(#${id})`}
        />
      </Svg>
    </Animated.View>
  );
};

/**
 * Soft light at the screen bottom, under the voice controls. Three colored
 * blobs drift slowly, and grow and brighten with the voice level. Paused: a
 * faint rest state. Getting ready: a slow pulse. Reduced motion: no drift.
 */
export const VoiceGlow = ({
  level,
  isPaused,
  isPreparing,
}: {
  /** Live input level, 0 to 1. */
  level: SharedValue<number>;
  isPaused: boolean;
  isPreparing: boolean;
}) => {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const isReducedMotion = useReducedMotion();
  const isDark = useColorScheme() === "dark";
  const time = useSharedValue(0);
  const glow = useSharedValue(0);
  const paused = useSharedValue(isPaused);
  const preparing = useSharedValue(isPreparing);

  useEffect(() => {
    paused.set(isPaused);
    preparing.set(isPreparing);
  }, [paused, preparing, isPaused, isPreparing]);

  useFrameCallback(({ timeSincePreviousFrame }) => {
    const elapsed = timeSincePreviousFrame ?? 16;
    if (!isReducedMotion) {
      time.set(time.get() + elapsed);
    }
    let target = level.get();
    if (paused.get()) {
      target = 0;
    } else if (preparing.get()) {
      target = 0.25 + 0.15 * Math.sin(time.get() / 260);
    }
    const current = glow.get();
    const follow = target > current ? RISE_MS : FALL_MS;
    glow.set(current + (target - current) * Math.min(1, elapsed / follow));
  });

  const strength = isDark ? 1 : 0.8;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="voice-glow"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        height: HEIGHT,
        overflow: "hidden",
      }}
    >
      {[colors.tint, PURPLE, PINK].map((color, index) => (
        <Blob
          key={color}
          index={index}
          color={color}
          time={time}
          glow={glow}
          width={width}
          strength={strength}
        />
      ))}
    </View>
  );
};
