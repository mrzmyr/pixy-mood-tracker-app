import { useEffect, useMemo, useRef } from "react";
import { Platform, View } from "react-native";
import { useKeepAwake } from "expo-keep-awake";
import * as Linking from "expo-linking";
import { Stack, useRouter } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Button from "@/components/button";
import RouteModalHeader from "@/components/route-modal-header";
import { Body, Headline } from "@/components/type";
import { askToCancel } from "@/lib/prompts";
import { SPACE } from "@/constants/space";
import { encodeLoggerPrefill } from "@/features/logger";
import type { LoggerPrefill } from "@/features/logger";
import { useDiscardGuard } from "@/hooks/use-discard-guard";
import useColors from "@/hooks/use-colors";
import useHaptics from "@/hooks/use-haptics";
import { t } from "@/lib/translation";
import { useAnalytics } from "@/state/analytics";
import { VoiceGlow } from "../components/voice-glow";
import { VoiceInputPill } from "../components/voice-input-pill";
import { VoiceTranscript } from "../components/voice-transcript";
import { matchTranscript } from "../match-transcript";
import { getMoodTriggers, matchMood } from "../mood-triggers";
import { useVoiceTerms } from "../use-voice-terms";
import { useVoiceTranscription } from "../use-voice-transcription";
import type { VoiceStatus } from "../use-voice-transcription";
import { blockedCopy } from "../blocked-copy";

/**
 * iOS sheet bar: no fill, so the transcript fades out under the close
 * button.
 */
const TRANSPARENT_BAR_OPTIONS = {
  headerTransparent: true,
  headerStyle: { backgroundColor: "transparent" },
};

// Shown in place of the transcript until the first word. Later the glow
// and the controls show the state.
const PLACEHOLDER: Partial<Record<VoiceStatus, () => string>> = {
  requesting: () => t("voice_preparing"),
  preparing: () => t("voice_preparing"),
  listening: () => t("voice_listening"),
};

/** Height of `VoiceInputPill`. */
const PILL_HEIGHT = 64;
/** Gap between the newest line and the controls: a new line rises from it. */
const LINE_GAP = SPACE.xxxl + SPACE.md;

// Prefill list each match kind goes to.
const PREFILL_LIST = {
  person: (prefill: LoggerPrefill) => prefill.people,
  tag: (prefill: LoggerPrefill) => prefill.tags,
  emotion: (prefill: LoggerPrefill) => prefill.emotions,
};

/**
 * Voice mode: listen, show the live transcript with detected people, tags,
 * emotions, and the first spoken mood highlighted, then open the quick
 * check-in prefilled. Nothing is saved here.
 */
export const VoiceMode = () => {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const analytics = useAnalytics();
  const haptics = useHaptics();
  const terms = useVoiceTerms();
  const moodTriggers = useMemo(() => getMoodTriggers(), []);
  const hasStarted = useRef(false);
  // Set when listening starts, in the start effect.
  const startedAt = useRef(0);
  // Screen lock would cut the recording mid-sentence.
  useKeepAwake();

  const voice = useVoiceTranscription({
    onPermissionDenied: (kind) =>
      analytics.track("voice:permission_denied", { kind }),
    onFailed: (error) =>
      analytics.track("voice:failed", { status: error.status }),
  });
  const hasText = voice.text.trim() !== "";

  const cancel = () => {
    voice.pause();
    analytics.track("voice:flow_cancelled", {
      duration_ms: Date.now() - startedAt.current,
      transcript_length: voice.text.length,
    });
  };
  // iOS: only the close button asks. A guard would also ask when the user
  // pulls the sheet down, although the sheet cannot close that way.
  const { allowLeave } = useDiscardGuard({
    isDirty: hasText && Platform.OS !== "ios",
    onDiscard: cancel,
  });

  const { start } = voice;
  useEffect(() => {
    // Start once on open.
    if (hasStarted.current) {
      return;
    }
    hasStarted.current = true;
    startedAt.current = Date.now();
    analytics.track("voice:flow_started");
    start();
  }, [analytics, start]);

  const close = async () => {
    if (hasText && Platform.OS === "ios") {
      try {
        await askToCancel();
      } catch {
        // Keep talking when the user dismisses the prompt.
        return;
      }
    }
    if (!hasText || Platform.OS === "ios") {
      cancel();
    }
    // Android with text: the discard guard asks first.
    router.back();
  };

  const finish = () => {
    const message = voice.stop();
    if (message.trim() === "") {
      return;
    }
    const prefill: LoggerPrefill = {
      message,
      tags: [],
      people: [],
      emotions: [],
      rating: matchMood(message, moodTriggers)?.rating,
      source: "voice",
      durationMs: Date.now() - startedAt.current,
    };
    for (const match of matchTranscript(message, terms)) {
      PREFILL_LIST[match.kind](prefill).push(match.id);
    }
    analytics.track("voice:flow_finished", {
      duration_ms: Date.now() - startedAt.current,
      transcript_length: message.length,
      tags_count: prefill.tags.length,
      people_count: prefill.people.length,
      emotions_count: prefill.emotions.length,
      has_rating: prefill.rating !== undefined,
    });
    haptics.selection();
    allowLeave();
    router.replace({
      pathname: "/check-in/[id]",
      params: { id: "new", prefill: encodeLoggerPrefill(prefill) },
    });
  };

  const { pause: handlePause, resume: handleResume } = voice;
  const isListening = voice.status === "listening";
  // Pause also cancels setup, so it counts as running.
  const isRunning = isListening || voice.status === "preparing";
  const isBlocked = voice.status === "denied" || voice.status === "failed";
  const blocked = blockedCopy(voice.status, voice.error?.status);
  const controlsBottom = insets.bottom + SPACE.sm;

  // White like a sheet, not the grouped page gray.
  const background = colors.menuListItemBackground;

  return (
    <View style={{ flex: 1, backgroundColor: background }} testID="voice-mode">
      <RouteModalHeader title="" onClose={close} closeTestID="voice-close" />
      {Platform.OS === "ios" && (
        <Stack.Screen options={TRANSPARENT_BAR_OPTIONS} />
      )}

      <VoiceTranscript
        text={voice.text}
        terms={terms}
        triggers={moodTriggers}
        background={background}
        placeholder={PLACEHOLDER[voice.status]?.()}
        // iOS: the transparent bar overlaps the screen top.
        topInset={Platform.OS === "ios" ? headerHeight : 0}
        bottomInset={isBlocked ? SPACE.lg : LINE_GAP}
        footerHeight={isBlocked ? 0 : controlsBottom + PILL_HEIGHT}
      />
      {/* Over the transcript: scrolled text fades out before the glow. */}
      {!isBlocked && (
        <VoiceGlow
          level={voice.level}
          isPaused={voice.status === "paused"}
          isPreparing={voice.status === "preparing"}
        />
      )}

      {isBlocked ? (
        <View
          style={{
            paddingHorizontal: SPACE.xl,
            paddingBottom: insets.bottom + SPACE.xl,
            gap: SPACE.md,
          }}
          accessibilityLiveRegion="polite"
        >
          <Headline accessibilityRole="header">{blocked.title}</Headline>
          <Body>{blocked.body}</Body>
          {voice.status === "denied" ? (
            <Button onPress={() => Linking.openSettings()}>
              {t("voice_open_settings")}
            </Button>
          ) : (
            <Button onPress={() => voice.start()}>
              {t("voice_try_again")}
            </Button>
          )}
          {hasText && (
            <Button type="secondary" onPress={finish}>
              {t("voice_done")}
            </Button>
          )}
        </View>
      ) : (
        <View
          style={{
            position: "absolute",
            left: SPACE.lg,
            right: SPACE.lg,
            bottom: controlsBottom,
          }}
        >
          <VoiceInputPill
            isRunning={isRunning}
            canResume={voice.status === "paused"}
            isListening={isListening}
            hasText={hasText}
            level={voice.level}
            hasWaveform={false}
            onPause={handlePause}
            onResume={handleResume}
            onDone={finish}
          />
        </View>
      )}
    </View>
  );
};
