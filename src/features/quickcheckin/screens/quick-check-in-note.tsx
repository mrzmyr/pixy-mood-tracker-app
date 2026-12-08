import memoize from "lodash/memoize";
import Mic from "lucide-react-native/icons/mic";
import { useRef, useState } from "react";
import { Keyboard, Pressable, ScrollView, View } from "react-native";
import type { LayoutChangeEvent, ViewProps } from "react-native";
import * as Reanimated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import TextArea from "@/components/text-area";
import { getTextStyle } from "@/components/typography";
import { MAX_MESSAGE_LENGTH } from "@/constants/config";
import { DURATION } from "@/constants/motion";
import { SPACE } from "@/constants/space";
import { isVoiceModeSupported, VoiceNoteText } from "@/features/voice";
import type { VoiceNoteHandle } from "@/features/voice";
import useColors from "@/hooks/use-colors";
import { t } from "@/lib/translation";
import { useFeatureFlag } from "@/state/feature-flags";
import { INSET } from "./quick-check-in-section";

/**
 * Note grows from one line up to about five. iOS puts the line height slack
 * above the text, so the top padding is 4 pt smaller: one line then sits in
 * the vertical middle. Set top and bottom: `paddingVertical` would lose to
 * the `paddingTop` of `TextArea`.
 */
const NOTE_STYLE = {
  height: undefined,
  maxHeight: 140,
  paddingTop: 10,
  paddingBottom: 14,
};

/** Mic button in the note field. A one-line field is 48 pt high. */
const MIC_SIZE = 36;
const MIC_INSET = 6;
const NOTE_STYLE_WITH_MIC = {
  ...NOTE_STYLE,
  paddingRight: MIC_SIZE + 2 * MIC_INSET,
};
/** Voice input pill at the bottom edge, and the space above it. */
const PILL_SPACE = 96;

// Built on first render, never at module load: expo-router's Jest mock of
// reanimated is empty. Without reanimated, a plain view and no transition.
const hasReanimated = () => "createAnimatedComponent" in Reanimated;
// SAFETY: the plain view runs only under the empty Jest mock. It takes the
// same props; Jest never runs transitions.
const getAnimatedView = memoize(
  () =>
    (hasReanimated()
      ? Reanimated.default.View
      : View) as typeof Reanimated.default.View
);
const getTransition = memoize(() =>
  hasReanimated()
    ? Reanimated.css.create({
        focus: {
          transitionProperty: ["minHeight", "opacity"],
          transitionDuration: DURATION.base,
          // `move` curve of `motion.ts`.
          transitionTimingFunction: Reanimated.cubicBezier(0.2, 0, 0, 1),
        },
      }).focus
    : null
);
/** Reduced motion from reanimated; off when reanimated is missing. */
const useIsReducedMotion: () => boolean = hasReanimated()
  ? Reanimated.useReducedMotion
  : () => false;

/**
 * View that eases `minHeight` and `opacity` changes: the note grows and the
 * rest fades while voice input listens. Reduced motion: no easing.
 */
export const FocusView = ({ style, ...props }: ViewProps) => {
  const isReducedMotion = useIsReducedMotion();
  const AnimatedView = getAnimatedView();
  return (
    // oxlint-disable-next-line react/static-components -- memoized above, same component on every render.
    <AnimatedView
      {...props}
      style={[style, isReducedMotion ? null : getTransition()]}
    />
  );
};

/** Voice input state of the note, from `useNoteVoice`. */
interface NoteVoice {
  /** Height of the note while it fills the slide. */
  height: number;
  /** Note length before listening started. `undefined`: not listening. */
  spokenFrom: number | undefined;
}

/**
 * Voice input for the quick check-in note, behind flag `voice-mode`. While
 * it listens, the sections fade out and the note fills the slide; the pill
 * of `VoiceNoteButton` ends it.
 */
export const useNoteVoice = ({
  message,
  onMessage,
}: {
  message: string;
  onMessage: (message: string) => void;
}) => {
  const insets = useSafeAreaInsets();
  const isAvailable = useFeatureFlag("voice-mode") && isVoiceModeSupported;
  const button = useRef<VoiceNoteHandle>(null);
  const pageRef = useRef<ScrollView>(null);
  const [spokenFrom, setSpokenFrom] = useState<number>();
  const [pageHeight, setPageHeight] = useState(0);
  const note: NoteVoice = {
    height: pageHeight - insets.bottom - PILL_SPACE,
    spokenFrom,
  };

  return {
    isListening: spokenFrom !== undefined,
    /** Ref of the page scroll view: voice input starts at its top. */
    pageRef,
    /** `onLayout` of the page scroll view. */
    handlePageLayout: (event: LayoutChangeEvent) =>
      setPageHeight(event.nativeEvent.layout.height),
    /** Voice props of `Note`. */
    noteProps: {
      voice: isAvailable ? note : undefined,
      onDictate: () => button.current?.start(),
    },
    /** Props of `VoiceNoteButton`. `undefined`: no voice input. */
    voiceButton: isAvailable
      ? {
          ref: button,
          hasButton: false,
          getNote: () => message,
          onStart: () => {
            Keyboard.dismiss();
            pageRef.current?.scrollTo({ y: 0, animated: false });
            setSpokenFrom(message.length);
          },
          onText: (text: string) =>
            onMessage(text.slice(0, MAX_MESSAGE_LENGTH)),
          onStop: (text: string) => {
            onMessage(text.slice(0, MAX_MESSAGE_LENGTH));
            setSpokenFrom(undefined);
          },
        }
      : undefined,
  };
};

/**
 * The note, above the sections. Always open. With `voice`, a mic in the
 * field starts voice input: the field goes away and the note text fills the
 * slide, with the spoken words animating in.
 */
export const Note = ({
  message,
  onChange,
  voice,
  onDictate,
}: {
  message: string;
  onChange: (message: string) => void;
  /** Set when voice input is available. */
  voice?: NoteVoice;
  /** Mic press. */
  onDictate: () => void;
}) => {
  const colors = useColors();
  const live = useRef<ScrollView>(null);
  const isListening = voice?.spokenFrom !== undefined;

  return (
    <FocusView
      style={{
        paddingHorizontal: INSET,
        paddingBottom: SPACE.xxl,
        minHeight: isListening ? voice.height : 0,
      }}
    >
      <TextArea
        testID="quick-check-in-note"
        accessibilityLabel={t("logger_step_message")}
        placeholder={t("log_note_question")}
        value={message}
        onChange={onChange}
        maxLength={MAX_MESSAGE_LENGTH}
        editable={!isListening}
        // While listening, `VoiceNoteText` shows the note.
        hidden={isListening}
        style={voice ? NOTE_STYLE_WITH_MIC : NOTE_STYLE}
      />
      {voice && (
        <FocusView
          pointerEvents={isListening ? "none" : "auto"}
          accessibilityElementsHidden={isListening}
          importantForAccessibility={
            isListening ? "no-hide-descendants" : "auto"
          }
          style={{
            position: "absolute",
            right: INSET + MIC_INSET,
            bottom: SPACE.xxl + MIC_INSET,
            opacity: isListening ? 0 : 1,
          }}
        >
          <Pressable
            testID="quick-check-in-voice-note"
            accessibilityRole="button"
            accessibilityLabel={t("voice_note")}
            hitSlop={MIC_INSET}
            onPress={onDictate}
            style={{
              width: MIC_SIZE,
              height: MIC_SIZE,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Mic width={20} height={20} color={colors.textSecondary} />
          </Pressable>
        </FocusView>
      )}
      {voice?.spokenFrom !== undefined && (
        // Follows the newest words once the note is longer than the slide.
        <ScrollView
          ref={live}
          pointerEvents="none"
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => live.current?.scrollToEnd()}
          style={{
            position: "absolute",
            top: NOTE_STYLE.paddingTop,
            bottom: 0,
            left: INSET,
            right: INSET,
          }}
        >
          <VoiceNoteText
            text={message}
            newFrom={voice.spokenFrom}
            placeholder={t("voice_listening")}
            placeholderColor={colors.textInputPlaceholder}
            style={[getTextStyle("copy", 18), { color: colors.textInputText }]}
          />
        </ScrollView>
      )}
    </FocusView>
  );
};
