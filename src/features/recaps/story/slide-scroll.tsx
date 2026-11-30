import { createContext, use, useState } from "react";
import MaskedView from "@react-native-masked-view/masked-view";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, ScrollView, View } from "react-native";
import type {
  NativeScrollEvent,
  NativeSyntheticEvent,
  PressableProps,
  ScrollViewProps,
} from "react-native";

/** Tap and hold handlers of the story player. */
export type StoryPressProps = Pick<
  PressableProps,
  "delayLongPress" | "onLongPress" | "onPressOut" | "onPressIn" | "onPress"
>;

const FADE_HEIGHT = 40;

const PressPropsContext = createContext<StoryPressProps | null>(null);

/**
 * Scroll view with the story's tap and hold on its content. iOS does not
 * scroll a scroll view while an ancestor holds the touch, so the player's
 * full-screen press must not be the one that takes it.
 */
export const StoryScrollView = ({ children, ...props }: ScrollViewProps) => {
  const press = use(PressPropsContext);
  return (
    <ScrollView {...props}>
      <Pressable
        accessible={false}
        style={{ flexGrow: 1, flexShrink: 1 }}
        {...press}
      >
        {children}
      </Pressable>
    </ScrollView>
  );
};

/** Opaque edge, or a fade while content hides past it. */
const Edge = ({
  isFaded,
  side,
}: {
  isFaded: boolean;
  side: "top" | "bottom";
}) =>
  isFaded ? (
    <LinearGradient
      colors={
        side === "top" ? ["transparent", "#000"] : ["#000", "transparent"]
      }
      style={{ height: FADE_HEIGHT }}
    />
  ) : (
    <View style={{ height: FADE_HEIGHT, backgroundColor: "#000" }} />
  );

/**
 * Slide content that scrolls when it is taller than the space between the
 * bars and the bottom buttons. A mask, not a color overlay, fades the
 * edges where content hides, so it works on the sky. Content that fits
 * does not scroll, so drags there keep their story gestures. Fills the
 * space at least, so slides that grow with `flex: 1` keep their layout.
 *
 * `scrollsItself`: the slide gets exactly the space and scrolls part of
 * itself with `StoryScrollView`. Masks do not nest on iOS.
 */
export const SlideScroll = ({
  press,
  scrollsItself = false,
  children,
}: {
  press: StoryPressProps;
  scrollsItself?: boolean;
  children: React.ReactNode;
}) => {
  const [viewport, setViewport] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const [isAtTop, setIsAtTop] = useState(true);
  const [isAtEnd, setIsAtEnd] = useState(false);
  const isOverflowing = viewport > 0 && contentHeight > viewport + 1;

  if (scrollsItself) {
    return <PressPropsContext value={press}>{children}</PressPropsContext>;
  }

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    setIsAtTop(contentOffset.y <= 1);
    setIsAtEnd(
      contentOffset.y + layoutMeasurement.height >= contentSize.height - 1
    );
  };

  return (
    <MaskedView
      style={{ flex: 1 }}
      androidRenderingMode="hardware"
      maskElement={
        <View style={{ flex: 1 }}>
          <Edge side="top" isFaded={isOverflowing && !isAtTop} />
          <View style={{ flex: 1, backgroundColor: "#000" }} />
          <Edge side="bottom" isFaded={isOverflowing && !isAtEnd} />
        </View>
      }
    >
      <PressPropsContext value={press}>
        <StoryScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
          scrollEnabled={isOverflowing}
          alwaysBounceVertical={false}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onScroll}
          onLayout={(event) => setViewport(event.nativeEvent.layout.height)}
          onContentSizeChange={(_, height) => setContentHeight(height)}
          testID="recap-story-slide-scroll"
        >
          {children}
        </StoryScrollView>
      </PressPropsContext>
    </MaskedView>
  );
};
