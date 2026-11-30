import { useCallback, useEffect, useEffectEvent, useState } from "react";
import type { ComponentType } from "react";
import { BackHandler, Pressable, StyleSheet, View } from "react-native";
import { GlassView } from "expo-glass-effect";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";
import Mic from "lucide-react-native/icons/mic";
import SquarePen from "lucide-react-native/icons/square-pen";
import Zap from "lucide-react-native/icons/zap";
import { Label } from "@/components/typography";
import useColors from "@/hooks/use-colors";
import { t } from "@/lib/translation";
import { isVoiceModeSupported } from "@/features/voice";
import { useAnalytics } from "@/state/analytics";
import { useFeatureFlag } from "@/state/feature-flags";
import { SHADOW } from "@/constants/shadow";
import { SPACE } from "@/constants/space";
import { DURATION, getEasing } from "@/constants/motion";
import { HAS_GLASS, IS_ANDROID, SIZE } from "./float-button-metrics";

const ACTION_SIZE = 44;
const ACTION_RADIUS = IS_ANDROID ? 12 : ACTION_SIZE / 2;
const LABEL_HEIGHT = 36;
// Delay between actions as they open, nearest to the add button first.
const STAGGER = 35;
const SCRIM_OPACITY = 0.85;

const styles = StyleSheet.create({
  stack: {
    position: "absolute",
    right: 20 + (SIZE - ACTION_SIZE) / 2,
    flexDirection: "column-reverse",
    alignItems: "flex-end",
    gap: SPACE.md,
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACE.md,
  },
  label: {
    height: LABEL_HEIGHT,
    paddingHorizontal: SPACE.md,
    justifyContent: "center",
  },
  icon: {
    width: ACTION_SIZE,
    height: ACTION_SIZE,
    justifyContent: "center",
    alignItems: "center",
  },
});

/** Voice mode and quick check-in, each behind its feature flag. */
const useDialFlags = () => {
  const showVoice = useFeatureFlag("voice-mode") && isVoiceModeSupported;
  const showCheckIn = useFeatureFlag("quick-check-in");
  return { showVoice, showCheckIn };
};

/**
 * Open state of the speed dial. `isEnabled`: the add button opens the dial
 * instead of the logger. The dial closes when the screen gets focus and when
 * the add button hides (`isVisible` false), for example under the filters
 * sheet.
 */
export const useSpeedDial = (isVisible: boolean) => {
  const { showVoice, showCheckIn } = useDialFlags();
  const isEnabled = showVoice || showCheckIn;
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => setIsOpen(false), []);
  useFocusEffect(close);
  if (isOpen && !isVisible) {
    setIsOpen(false);
  }
  return {
    isEnabled,
    isShown: isEnabled && isVisible,
    isOpen,
    handleClose: close,
    handleToggle: () => setIsOpen((open) => !open),
  };
};

/** Floating surface: Liquid Glass on iOS 26, fill and float shadow elsewhere. */
const Surface = ({
  radius,
  style,
  children,
}: {
  radius: number;
  style: object;
  children: React.ReactNode;
}) => {
  const colors = useColors();
  return (
    <View
      style={[
        style,
        { borderRadius: radius },
        !HAS_GLASS && {
          backgroundColor: colors.tertiaryButtonBackground,
          boxShadow: SHADOW.float,
        },
      ]}
    >
      {HAS_GLASS && (
        <GlassView
          style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
        />
      )}
      {children}
    </View>
  );
};

const DialAction = ({
  icon: Icon,
  label,
  accessibilityLabel,
  testID,
  index,
  isOpen,
  onPress,
}: {
  icon: ComponentType<{ width: number; height: number; color: string }>;
  label: string;
  /** Full name of the action. The visible label is one word. */
  accessibilityLabel: string;
  testID: string;
  /** 0 sits right above the add button. */
  index: number;
  isOpen: boolean;
  onPress: () => void;
}) => {
  const colors = useColors();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      isOpen
        ? withDelay(
            index * STAGGER,
            withTiming(1, { duration: DURATION.base, easing: getEasing("out") })
          )
        : withTiming(0, {
            duration: DURATION.fast,
            easing: getEasing("standard"),
          })
    );
  }, [isOpen, index, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [
      { translateY: interpolate(progress.get(), [0, 1], [SPACE.sm, 0]) },
    ],
  }));

  return (
    <Animated.View style={style}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={({ pressed }) => [styles.action, { opacity: pressed ? 0.7 : 1 }]}
      >
        <Surface radius={LABEL_HEIGHT / 2} style={styles.label}>
          <Label size={16} strong style={{ color: colors.tertiaryButtonText }}>
            {label}
          </Label>
        </Surface>
        <Surface radius={ACTION_RADIUS} style={styles.icon}>
          <Icon width={20} height={20} color={colors.tertiaryButtonText} />
        </Surface>
      </Pressable>
    </Animated.View>
  );
};

const Scrim = ({
  progress,
  onPress,
}: {
  progress: SharedValue<number>;
  onPress: () => void;
}) => {
  const colors = useColors();
  const style = useAnimatedStyle(() => ({
    opacity: progress.get() * SCRIM_OPACITY,
  }));
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: colors.calendarBackground },
        style,
      ]}
    >
      <Pressable
        accessible={false}
        style={StyleSheet.absoluteFill}
        onPress={onPress}
      />
    </Animated.View>
  );
};

/**
 * Labeled actions above the calendar add button: quick check-in, voice, and
 * new entry. The add button opens and closes it. A press on the scrim or
 * Android back closes it.
 */
export const CalendarSpeedDial = ({
  isOpen,
  hasTodayEntry,
  onClose,
  onAddEntry,
}: {
  isOpen: boolean;
  hasTodayEntry: boolean;
  onClose: () => void;
  onAddEntry: () => void;
}) => {
  const router = useRouter();
  const analytics = useAnalytics();
  const insets = useSafeAreaInsets();
  const { showVoice, showCheckIn } = useDialFlags();
  const scrim = useSharedValue(0);

  useEffect(() => {
    scrim.set(
      withTiming(isOpen ? 1 : 0, {
        duration: DURATION.base,
        easing: getEasing("standard"),
      })
    );
  }, [isOpen, scrim]);

  const onBack = useEffectEvent(() => {
    onClose();
    return true;
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      onBack
    );
    return () => subscription.remove();
  }, [isOpen]);

  const pick = (action: () => void) => {
    onClose();
    action();
  };

  // Nearest to the add button first.
  const actions = [
    {
      icon: SquarePen,
      label: t("calendar_dial_reflect"),
      accessibilityLabel: t("add_today_entry"),
      testID: "calendar-dial-entry",
      onPress: onAddEntry,
    },
    showVoice && {
      icon: Mic,
      label: t("calendar_dial_speak"),
      accessibilityLabel: t("voice_mode_open"),
      testID: "calendar-voice-entry",
      onPress: () => {
        analytics.track("calendar:voice_tapped", {
          has_entries: hasTodayEntry,
        });
        router.push("/logs/voice");
      },
    },
    showCheckIn && {
      icon: Zap,
      label: t("calendar_dial_quick"),
      accessibilityLabel: t("quick_check_in_setting"),
      testID: "calendar-quick-check-in",
      onPress: () => {
        analytics.track("calendar:check_in_tapped", {
          has_entries: hasTodayEntry,
        });
        router.push("/check-in/new");
      },
    },
  ].filter((action) => action !== false);

  return (
    <View
      pointerEvents={isOpen ? "box-none" : "none"}
      style={[StyleSheet.absoluteFill, { zIndex: 99 }]}
      importantForAccessibility={isOpen ? "auto" : "no-hide-descendants"}
      accessibilityElementsHidden={!isOpen}
    >
      <Scrim progress={scrim} onPress={onClose} />
      <View
        pointerEvents="box-none"
        style={[styles.stack, { bottom: 20 + insets.bottom + SIZE + SPACE.lg }]}
      >
        {actions.map((action, index) => (
          <DialAction
            key={action.testID}
            icon={action.icon}
            label={action.label}
            accessibilityLabel={action.accessibilityLabel}
            testID={action.testID}
            index={index}
            isOpen={isOpen}
            onPress={() => pick(action.onPress)}
          />
        ))}
      </View>
    </View>
  );
};
