import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import type { View as ViewType } from "react-native";
import { t } from "@/lib/translation";
import type { Period } from "../types";
import { monthYear } from "./format";
import { createImageGate } from "./image-gate";
import type { ImageGate } from "./image-gate";
import { ShareFrame } from "./share-frame";
import { shareStoryCard } from "./share-image";
import type { SlideContext } from "./slides";
import type { StoryPhoto, StorySlide } from "./types";

interface Capture {
  slide: StorySlide;
  ctx: SlideContext;
  photos: StoryPhoto[];
  gate: ImageGate;
}

/** "Pixy recap November 2026", "Pixy recap 2026". */
const getShareFileName = (period: Period) =>
  t("recaps_share_file_name", {
    period:
      period.kind === "year"
        ? period.start.slice(0, 4)
        : monthYear(period.start),
  });

/**
 * Share as an image: `share` draws a `ShareFrame` of the slide under the
 * story, captures it once laid out with its images loaded, and opens the
 * share sheet. Render `frame` before the story, so the story covers it.
 * `isSharing` stays on from the tap until the sheet closes.
 */
export const useShareFrame = () => {
  const frameView = useRef<ViewType>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [capture, setCapture] = useState<Capture | null>(null);

  const share = ({
    slide,
    ctx,
    photos,
    dialogTitle,
    onShared,
  }: {
    slide: StorySlide;
    ctx: SlideContext;
    /** Photos of the last slide's card. */
    photos: StoryPhoto[];
    dialogTitle: string;
    onShared: () => void;
  }) => {
    if (isSharing) {
      return;
    }
    setIsSharing(true);
    const gate = createImageGate(() => {
      void shareStoryCard({
        view: frameView.current,
        fileName: getShareFileName(ctx.period),
        dialogTitle,
        onCaptured: () => setCapture(null),
        onDone: () => setIsSharing(false),
        onShared,
      });
    });
    setCapture({ slide, ctx, photos, gate });
  };

  // Under the story: never on screen, only in the capture.
  const frame = capture ? (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { alignItems: "flex-start" }]}
    >
      <ShareFrame
        slide={capture.slide}
        ctx={capture.ctx}
        photos={capture.photos}
        frameRef={frameView}
        gate={capture.gate}
      />
    </View>
  ) : null;

  return { isSharing, share, frame };
};
