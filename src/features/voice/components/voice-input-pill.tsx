import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { GlassView, isGlassEffectAPIAvailable } from "expo-glass-effect";
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
} from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";
import Check from "lucide-react-native/icons/check";
import Pause from "lucide-react-native/icons/pause";
import Play from "lucide-react-native/icons/play";
import { Label } from "@/components/typography";
import { DURATION, getEasing } from "@/constants/motion";
import { RADIUS } from "@/constants/radius";
import { SHADOW } from "@/constants/shadow";
import { SPACE } from "@/constants/space";
import useColors from "@/hooks/use-colors";
import { t } from "@/lib/translation";
import { VoiceWaveform } from "./voice-waveform";

const PILL_HEIGHT = 64;
const BUTTON_SIZE = 48;
const TICK_MS = 250;
const ICON_SIZE = 22;
/** Pause button grows into the resume button, and back. */
const MORPH_MS = 300;
// Pause and play icons turn into each other.
const ICON_SWAP = {
  transitionProperty: ["opacity" as const, "transform" as const],
  transitionDuration: MORPH_MS,
  transitionTimingFunction: "ease-out" as const,
};
// iOS 26+: Liquid Glass capsule, like the float buttons. Elsewhere a plain
// fill with the float shadow.
const HAS_GLASS = Platform.OS === "ios" && isGlassEffectAPIAvailable();

const formatElapsed = (ms: number) => {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

/** Listening time. Counts only while listening, holds while paused. */
const useElapsed = (isListening: boolean) => {
  const [elapsed, setElapsed] = useState(0);
  const total = useRef(0);
  useEffect(() => {
    if (!isListening) {
      return;
    }
    const startedAt = Date.now();
    const base = total.current;
    const id = setInterval(() => {
      total.current = base + Date.now() - startedAt;
      setElapsed(total.current);
    }, TICK_MS);
    return () => {
      total.current = base + Date.now() - startedAt;
      clearInterval(id);
    };
  }, [isListening]);
  return elapsed;
};

/**
 * Voice mode controls in one capsule, like a chat voice input: pause left,
 * scrolling waveform and listening time, done right in the tint color.
 * Paused: the left button grows into a labeled resume button. Waveform
 * scrolls in from the right; silence shows as dots.
 */
export const VoiceInputPill = ({
  isRunning,
  canResume,
  isListening,
  hasText,
  level,
  doneLabel = t("voice_done"),
  hasWaveform = true,
  onPause,
  onResume,
  onDone,
}: {
  /** Listening or getting ready: the left button pauses. */
  isRunning: boolean;
  /** Paused: the left button resumes. */
  canResume: boolean;
  isListening: boolean;
  hasText: boolean;
  level: SharedValue<number>;
  /** Accessibility label of the check. */
  doneLabel?: string;
  /** False where something else shows the voice, such as a glow. */
  hasWaveform?: boolean;
  onPause: () => void;
  onResume: () => void;
  onDone: () => void;
}) => {
  const colors = useColors();
  const elapsed = useElapsed(isListening);

  return (
    <View
      style={{
        height: PILL_HEIGHT,
        borderRadius: RADIUS.full,
        flexDirection: "row",
        alignItems: "center",
        gap: SPACE.md,
        paddingHorizontal: SPACE.sm,
        ...(!HAS_GLASS && {
          backgroundColor: colors.background,
          boxShadow: SHADOW.float,
        }),
      }}
    >
      {HAS_GLASS && (
        <GlassView
          style={[StyleSheet.absoluteFill, { borderRadius: RADIUS.full }]}
        />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isRunning ? t("voice_pause") : t("voice_resume")}
        testID="voice-pause"
        disabled={!isRunning && !canResume}
        onPress={isRunning ? onPause : onResume}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        <Animated.View
          layout={LinearTransition.duration(MORPH_MS).easing(getEasing("move"))}
          style={{
            minWidth: BUTTON_SIZE,
            height: BUTTON_SIZE,
            borderRadius: RADIUS.full,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: SPACE.xs,
            paddingHorizontal: isRunning ? 0 : SPACE.lg,
            // See-through system fill: reads on glass and on the plain capsule.
            backgroundColor: colors.textInputBackground,
          }}
        >
          <View style={{ width: ICON_SIZE, height: ICON_SIZE }}>
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                ICON_SWAP,
                {
                  opacity: isRunning ? 1 : 0,
                  transform: [
                    { scale: isRunning ? 1 : 0.5 },
                    { rotate: isRunning ? "0deg" : "60deg" },
                  ],
                },
              ]}
            >
              <Pause
                width={ICON_SIZE}
                height={ICON_SIZE}
                color={colors.text}
                fill={colors.text}
              />
            </Animated.View>
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                ICON_SWAP,
                {
                  opacity: isRunning ? 0 : 1,
                  transform: [
                    { scale: isRunning ? 0.5 : 1 },
                    { rotate: isRunning ? "-60deg" : "0deg" },
                  ],
                },
              ]}
            >
              <Play
                width={ICON_SIZE}
                height={ICON_SIZE}
                color={colors.text}
                fill={colors.text}
              />
            </Animated.View>
          </View>
          {!isRunning && (
            <Animated.View
              entering={FadeIn.duration(DURATION.base).delay(DURATION.press)}
              exiting={FadeOut.duration(DURATION.press)}
            >
              <Label size={16} style={{ color: colors.text }}>
                {t("voice_resume")}
              </Label>
            </Animated.View>
          )}
        </Animated.View>
      </Pressable>
      <View style={{ flex: 1, overflow: "hidden", alignItems: "flex-end" }}>
        {hasWaveform && (
          <VoiceWaveform
            level={level}
            isActive={isListening}
            color={colors.text}
          />
        )}
      </View>
      <Label
        size={14}
        style={{ color: colors.textSecondary, fontVariant: ["tabular-nums"] }}
        accessibilityElementsHidden
        importantForAccessibility="no"
        testID="voice-elapsed"
      >
        {formatElapsed(elapsed)}
      </Label>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={doneLabel}
        accessibilityState={{ disabled: !hasText }}
        testID="voice-done"
        disabled={!hasText}
        onPress={onDone}
        style={({ pressed }) => ({
          width: BUTTON_SIZE,
          height: BUTTON_SIZE,
          borderRadius: RADIUS.full,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: hasText
            ? colors.primaryButtonBackground
            : colors.primaryButtonBackgroundDisabled,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Check
          width={24}
          height={24}
          color={
            hasText
              ? colors.primaryButtonText
              : colors.primaryButtonTextDisabled
          }
          strokeWidth={2.5}
        />
      </Pressable>
    </View>
  );
};
