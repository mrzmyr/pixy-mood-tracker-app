import chroma from "chroma-js";
import { LinearGradient } from "expo-linear-gradient";
import { memo, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import Animated, {
  LinearTransition,
  useReducedMotion,
} from "react-native-reanimated";
import type { CSSAnimationKeyframes } from "react-native-reanimated";
import { getTextRevealKeyframes } from "@/components/text-reveal-parts";
import { getTextStyle } from "@/components/typography";
import { getEasing } from "@/constants/motion";
import { RADIUS } from "@/constants/radius";
import { SPACE } from "@/constants/space";
import useColors from "@/hooks/use-colors";
import { findHighlights } from "../highlights";
import type { VoiceTerm } from "../match-transcript";
import type { MoodTrigger } from "../mood-triggers";
import { getTranscriptWords } from "../transcript-words";
import type { TranscriptWord } from "../transcript-words";
import { VoiceMark } from "./voice-mark";

/** Height where the oldest lines dissolve into the background. */
const FADE_HEIGHT = 96;
const TEXT_STYLE = getTextStyle("copy", 24);
const LINE_HEIGHT = TEXT_STYLE.lineHeight ?? 32;
/** Fill behind a match: lower than the line, so fills on two lines keep a gap. */
const FILL_HEIGHT = 26;
/** Highlight: medium weight, text color unchanged. */
const MENTION_STYLE = { fontWeight: "500" } as const;
// Same keyframes as the recap stories (`TextReveal`), per letter.
const KEYFRAMES = getTextRevealKeyframes(TEXT_STYLE.fontSize ?? 24);
const FADE_KEYFRAMES = { from: { opacity: 0 }, to: { opacity: 1 } };
const LETTER_DURATION_MS = 450;
const LETTER_STAGGER_MS = 20;
// The recognizer sends words in bursts. Words of one burst follow each
// other, and a long burst still starts within BURST_MAX_MS.
const WORD_STAGGER_MS = 90;
const BURST_MAX_MS = 600;
/** Newest words that still hold animated letters. Older ones are done. */
const ANIMATED_WORDS = 24;
/** A new line glides up for this long. */
const LINE_GLIDE_MS = 520;
/** Closer than this to the end counts as reading the newest line. */
const FOLLOW_DISTANCE = 40;

const styles = StyleSheet.create({
  lines: { flexDirection: "row", flexWrap: "wrap" },
  word: { flexDirection: "row", alignItems: "center", height: LINE_HEIGHT },
  segment: {
    flexDirection: "row",
    alignItems: "center",
    height: LINE_HEIGHT,
  },
  // Padding and margin cancel out, so a match takes the same width as
  // plain text and the fill reaches a little past the letters.
  match: { paddingHorizontal: SPACE.xs, marginHorizontal: -SPACE.xs },
  matchStart: { paddingRight: 0, marginRight: 0 },
  matchMiddle: { paddingHorizontal: 0, marginHorizontal: 0 },
  matchEnd: { paddingLeft: 0, marginLeft: 0 },
  fill: {
    position: "absolute",
    left: 0,
    right: 0,
    top: (LINE_HEIGHT - FILL_HEIGHT) / 2,
    height: FILL_HEIGHT,
    borderRadius: RADIUS.sm,
  },
  fillStart: { borderTopRightRadius: 0, borderBottomRightRadius: 0 },
  fillMiddle: { borderRadius: 0 },
  fillEnd: { borderTopLeftRadius: 0, borderBottomLeftRadius: 0 },
  icon: { marginRight: SPACE.xs },
});

const MATCH_JOIN_STYLE = {
  start: styles.matchStart,
  middle: styles.matchMiddle,
  end: styles.matchEnd,
};
const FILL_JOIN_STYLE = {
  start: styles.fillStart,
  middle: styles.fillMiddle,
  end: styles.fillEnd,
};

const enter = (keyframes: CSSAnimationKeyframes, delay: number) => ({
  animationName: keyframes,
  animationDuration: LETTER_DURATION_MS,
  animationDelay: delay,
  animationFillMode: "backwards" as const,
  animationTimingFunction: "ease-out" as const,
});

interface WordProps {
  word: TranscriptWord;
  /** Start of this word's first letter after it shows. */
  delay: number;
  /** Letters animate in. False for old words and reduced motion. */
  isAnimated: boolean;
  color: string;
  fill: string;
}

const isSameWord = (a: WordProps, b: WordProps) =>
  a.delay === b.delay &&
  a.isAnimated === b.isAnimated &&
  a.color === b.color &&
  a.fill === b.fill &&
  a.word.join === b.word.join &&
  a.word.mark?.kind === b.word.mark?.kind &&
  a.word.mark?.id === b.word.mark?.id &&
  a.word.segments.length === b.word.segments.length &&
  a.word.segments.every(
    (segment, index) =>
      segment.text === b.word.segments[index]?.text &&
      segment.isHighlight === b.word.segments[index]?.isHighlight
  );

/**
 * One word, letter by letter. The icon of a match counts as its first
 * letter, so it enters with the same motion and timing as the text. Every
 * segment keeps its wrapper, so a word that turns into a match later keeps
 * its letters and does not animate again.
 */
const WordView = ({ word, delay, isAnimated, color, fill }: WordProps) => {
  const Letter = isAnimated ? Animated.Text : Text;
  // Place of each segment's first letter in the word. The icon takes 0.
  const segments = word.segments.map((segment, index) => ({
    ...segment,
    start:
      (word.mark ? 1 : 0) +
      word.segments
        .slice(0, index)
        .reduce((sum, before) => sum + [...before.text].length, 0),
  }));
  const lastIndex = segments.length - 1;
  // Inside a match over several words, the fill also covers the space.
  const hasSpaceInFill =
    (word.join === "start" || word.join === "middle") &&
    segments[lastIndex]?.isHighlight === true;

  return (
    <View style={styles.word}>
      {segments.map(({ text, isHighlight, start }, index) => {
        const isFirstHighlight =
          isHighlight && !segments.slice(0, index).some((s) => s.isHighlight);
        const letters = [...text];
        if (hasSpaceInFill && index === lastIndex) {
          letters.push(" ");
        }
        return (
          <View
            // oxlint-disable-next-line react-doctor/no-array-index-as-key -- segments of one word never reorder
            key={index}
            style={[
              styles.segment,
              isHighlight && styles.match,
              isHighlight && word.join && MATCH_JOIN_STYLE[word.join],
            ]}
          >
            <Animated.View
              style={[
                styles.fill,
                word.join && FILL_JOIN_STYLE[word.join],
                {
                  backgroundColor: isHighlight ? fill : "transparent",
                  transitionProperty: "backgroundColor",
                  transitionDuration: LETTER_DURATION_MS,
                },
                isAnimated &&
                  enter(FADE_KEYFRAMES, delay + start * LETTER_STAGGER_MS),
              ]}
            />
            {isFirstHighlight && word.mark && (
              <Animated.View
                style={[styles.icon, isAnimated && enter(KEYFRAMES, delay)]}
              >
                <VoiceMark mark={word.mark} />
              </Animated.View>
            )}
            {letters.map((letter, letterIndex) => (
              <Letter
                // oxlint-disable-next-line react-doctor/no-array-index-as-key -- a revised letter keeps its place and must not animate again
                key={letterIndex}
                style={[
                  TEXT_STYLE,
                  { color },
                  isHighlight && MENTION_STYLE,
                  isAnimated &&
                    enter(
                      KEYFRAMES,
                      delay + (start + letterIndex) * LETTER_STAGGER_MS
                    ),
                ]}
              >
                {letter}
              </Letter>
            ))}
          </View>
        );
      })}
      {!hasSpaceInFill && <Text style={TEXT_STYLE}> </Text>}
    </View>
  );
};
const Word = memo(WordView, isSameWord);

/**
 * Live transcript. Letters fade in and rise as words are recognized.
 * Newest line sits above the controls; a new line glides up from the gap
 * below it, and older lines dissolve at the top edge. Scrolls: after the
 * user scrolls up it stays there, and follows again once they are back at
 * the end. A known person, tag, emotion, or the first mood trigger gets a
 * soft fill, medium weight, and its icon before the word. Reduced motion:
 * words appear without animation.
 */
export const VoiceTranscript = ({
  text,
  terms,
  triggers,
  background,
  placeholder,
  topInset,
  bottomInset,
  footerHeight,
}: {
  text: string;
  terms: VoiceTerm[];
  triggers: MoodTrigger[];
  /** Screen color: the top fade blends into it. */
  background: string;
  /** Shown while there is no text yet. */
  placeholder?: string;
  /** Space the header covers at the top. */
  topInset: number;
  /** Gap under the newest line. A new line rises from it; scrolled text fades out in it. */
  bottomInset: number;
  /** Height of the controls under the transcript. Text never shows behind them. */
  footerHeight: number;
}) => {
  const colors = useColors();
  const isReducedMotion = useReducedMotion();
  const scroll = useRef<ScrollView>(null);
  const isFollowing = useRef(true);
  const words = useMemo(
    () => getTranscriptWords(text, findHighlights(text, terms, triggers)),
    [text, terms, triggers]
  );
  // Start delay per word, set once when the word first shows, so a later
  // render never restarts its animation. New words of one burst follow
  // each other.
  const [delays, setDelays] = useState<number[]>([]);
  if (delays.length !== words.length) {
    const burst = words.length - delays.length;
    const stagger = Math.min(
      WORD_STAGGER_MS,
      BURST_MAX_MS / Math.max(1, burst)
    );
    setDelays(
      burst > 0
        ? [...delays, ...Array.from({ length: burst }, (_, i) => i * stagger)]
        : delays.slice(0, words.length)
    );
  }
  const fade = chroma(background);
  const glide = LinearTransition.duration(LINE_GLIDE_MS).easing(
    getEasing("move")
  );

  const updateFollowing = ({
    nativeEvent: { contentOffset, contentSize, layoutMeasurement },
  }: NativeSyntheticEvent<NativeScrollEvent>) => {
    isFollowing.current =
      contentSize.height - contentOffset.y - layoutMeasurement.height <
      FOLLOW_DISTANCE;
  };

  return (
    <View style={{ flex: 1, marginBottom: footerHeight }}>
      <ScrollView
        ref={scroll}
        testID="voice-transcript-scroll"
        showsVerticalScrollIndicator={false}
        onScrollEndDrag={updateFollowing}
        onMomentumScrollEnd={updateFollowing}
        onContentSizeChange={() => {
          if (isFollowing.current) {
            scroll.current?.scrollToEnd({ animated: !isReducedMotion });
          }
        }}
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "flex-end",
          paddingHorizontal: SPACE.xl,
          paddingTop: topInset + FADE_HEIGHT / 2,
          paddingBottom: bottomInset,
        }}
      >
        <Animated.View
          layout={isReducedMotion ? undefined : glide}
          style={styles.lines}
          testID="voice-transcript"
          accessible
          accessibilityRole="text"
          accessibilityLabel={text === "" ? placeholder : text}
          accessibilityLiveRegion="polite"
        >
          {words.length === 0 && placeholder !== undefined && (
            <Text style={[TEXT_STYLE, { color: colors.textSecondary }]}>
              {placeholder}
            </Text>
          )}
          {words.map((word, index) => (
            <Word
              // oxlint-disable-next-line react-doctor/no-array-index-as-key -- a revised word keeps its place and must not animate again
              key={index}
              word={word}
              delay={delays[index] ?? 0}
              isAnimated={
                !isReducedMotion && index >= words.length - ANIMATED_WORDS
              }
              color={colors.text}
              fill={colors.chipBackground}
            />
          ))}
        </Animated.View>
      </ScrollView>
      <LinearGradient
        pointerEvents="none"
        colors={[fade.css(), fade.alpha(0.65).css(), fade.alpha(0).css()]}
        locations={[0, 0.42, 1]}
        style={[
          StyleSheet.absoluteFill,
          { bottom: undefined, height: topInset + FADE_HEIGHT },
        ]}
      />
      <LinearGradient
        pointerEvents="none"
        colors={[fade.alpha(0).css(), fade.css()]}
        style={[
          StyleSheet.absoluteFill,
          { top: undefined, height: bottomInset },
        ]}
      />
    </View>
  );
};
