import { fireEvent, render, screen } from "@testing-library/react-native";
import { use, useEffect } from "react";
import { Pressable, Text } from "react-native";
import { DefaultTheme, ThemeProvider } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { StoryPlayer } from "../story/story-player";
import type { PlayerSlide } from "../story/story-player";
import { StoryHoldContext } from "../story/hold-context";

const onRelease = jest.fn();

/** Slide content that holds the story while mounted, like an open detail. */
const HeldDetail = () => {
  const hold = use(StoryHoldContext);
  useEffect(() => {
    hold(true, onRelease);
  }, [hold]);
  return <Text>Detail</Text>;
};

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const SLIDES: PlayerSlide[] = ["One", "Two", "Three"].map((label) => ({
  key: label,
  theme: "night",
  content: <Text>{label}</Text>,
}));

const renderPlayer = async (slides: PlayerSlide[] = SLIDES) => {
  const onClose = jest.fn();
  const onSlideShown = jest.fn();
  await render(
    <ThemeProvider
      value={{
        ...DefaultTheme,
        dark: false,
        colors: { ...DefaultTheme.colors, ...Colors.light },
      }}
    >
      <SafeAreaProvider initialMetrics={METRICS}>
        <StoryPlayer
          slides={slides}
          onClose={onClose}
          onSlideShown={onSlideShown}
          renderBottom={(index, _theme, controls) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => controls.pause()}
            >
              <Text>{`bottom ${index}`}</Text>
            </Pressable>
          )}
        />
      </SafeAreaProvider>
    </ThemeProvider>
  );
  return { onClose, onSlideShown };
};

/**
 * Short tap at `x` points from the screen's left edge. `locationX` counts
 * from the touched view, here a child that starts 10 points left of the tap.
 */
const tap = async (x: number) =>
  await fireEvent.press(screen.getByTestId("recap-story-tap"), {
    nativeEvent: { pageX: x, locationX: 10 },
  });

describe("story player", () => {
  test("tap while a slide holds a detail releases it, not the slide", async () => {
    const { onSlideShown } = await renderPlayer([
      { key: "held", theme: "night", content: <HeldDetail /> },
      ...SLIDES,
    ]);

    await tap(300);

    expect(onRelease).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Detail")).toBeTruthy();
    expect(onSlideShown).not.toHaveBeenCalled();
  });

  test("tap on the right moves to the next slide", async () => {
    const { onSlideShown } = await renderPlayer();

    await tap(300);

    expect(screen.getByText("Two")).toBeTruthy();
    expect(screen.getByText("bottom 1")).toBeTruthy();
    expect(onSlideShown).toHaveBeenCalledWith(1);
  });

  test("tap on the left goes back, never before the first slide", async () => {
    const { onSlideShown } = await renderPlayer();

    await tap(300);
    await tap(40);
    await tap(40);

    expect(screen.getByText("One")).toBeTruthy();
    expect(onSlideShown.mock.calls).toEqual([[1], [0]]);
  });

  test("tap on the last slide closes the story", async () => {
    const { onClose } = await renderPlayer();

    await tap(300);
    await tap(300);
    await tap(300);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("slide that hides the bottom shows it again on the next slide", async () => {
    await renderPlayer([
      {
        key: "locked",
        theme: "night",
        content: <Text>Locked</Text>,
        isBottomHidden: true,
      },
      ...SLIDES,
    ]);

    expect(screen.queryByText("bottom 0")).toBeNull();

    await tap(300);

    expect(screen.getByText("bottom 1")).toBeTruthy();
  });

  test("close button closes the story", async () => {
    const { onClose } = await renderPlayer();

    await fireEvent.press(screen.getByLabelText("Close"));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("tap to the next slide plays a paused story again", async () => {
    await renderPlayer();

    await fireEvent.press(screen.getByLabelText("Pause"));
    await tap(300);

    expect(screen.getByText("Two")).toBeTruthy();
    expect(screen.getByLabelText("Pause")).toBeTruthy();
  });

  test("tap back plays a paused story again", async () => {
    await renderPlayer();

    await tap(300);
    await fireEvent.press(screen.getByLabelText("Pause"));
    await tap(40);

    expect(screen.getByText("One")).toBeTruthy();
    expect(screen.getByLabelText("Pause")).toBeTruthy();
  });

  test("a bottom action pauses the story until play", async () => {
    await renderPlayer();

    await fireEvent.press(screen.getByText("bottom 0"));

    expect(screen.getByLabelText("Play")).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Play"));

    expect(screen.getByLabelText("Pause")).toBeTruthy();
  });
});
