import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import type { View } from "react-native";
import { captureRef } from "react-native-view-shot";
import { createStructuredError } from "@/lib/errors";
import type { StructuredError } from "@/lib/errors";
import { reportError } from "@/lib/report-error";

/** view-shot returns a bare path; the share sheet wants a file URI. */
const toFileUri = (uri: string) =>
  uri.startsWith("file://") ? uri : `file://${uri}`;

/** Resolves after the next frame drew, so a state change shows in the capture. */
const nextFrame = () =>
  // oxlint-disable-next-line promise/avoid-new -- requestAnimationFrame reports only through its callback, so a Promise adapter is required
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

/** Characters iOS or Android reject in a file name. */
const UNSAFE_FILE_NAME = /[/\\:*?"<>|]/gu;

/**
 * Moves the capture to `<cache>/recap-share/<name>.png`, so the share sheet
 * shows the name instead of view-shot's UUID. The folder is replaced on
 * every share, so old captures do not pile up and names never collide.
 */
const nameCapture = (uri: string, name: string) => {
  const directory = new Directory(Paths.cache, "recap-share");
  directory.create({ intermediates: true, overwrite: true });
  const target = new File(
    directory,
    `${name.replace(UNSAFE_FILE_NAME, "-").trim()}.png`
  );
  new File(uri).move(target);
  return target.uri;
};

const describeCause = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

const report = (error: StructuredError) => {
  console.error(error);
  reportError(error);
};

/**
 * Captures the share card and opens the share sheet. Waits one frame first,
 * so the brand the caller just turned on is in the image. `onCaptured` runs
 * once the capture finished or failed. `onDone` runs once everything
 * settled: share sheet closed, or capture or sheet failed.
 * `onShared` runs when the sheet finished without error. Module level: a
 * `try` inside a component stops React Compiler.
 */
export const shareStoryCard = async ({
  view,
  fileName,
  dialogTitle,
  onCaptured,
  onDone,
  onShared,
}: {
  view: View | null;
  /** Shown in the share sheet header, without extension. */
  fileName: string;
  dialogTitle: string;
  onCaptured: () => void;
  onDone: () => void;
  onShared: () => void;
}) => {
  if (!view) {
    onCaptured();
    onDone();
    report(
      createStructuredError({
        status: "recap_story_share_card_missing",
        message: "Recap story share card is not mounted",
        why: "No share card view when the capture started",
        fix: "Tap Share again",
      })
    );
    return;
  }
  let uri: string;
  try {
    await nextFrame();
    uri = toFileUri(await captureRef(view));
  } catch (cause) {
    onCaptured();
    onDone();
    report(
      createStructuredError({
        status: "recap_story_capture_failed",
        message: "Recap story share card could not be captured",
        why: `react-native-view-shot failed: ${describeCause(cause)}`,
        fix: "Tap Share again. If it fails again, restart Pixy",
      })
    );
    return;
  }
  onCaptured();
  try {
    uri = nameCapture(uri, fileName);
  } catch (cause) {
    // The unnamed capture still shares; only the file name is lost.
    report(
      createStructuredError({
        status: "recap_story_file_name_failed",
        message: "Recap story share card could not be named",
        why: `expo-file-system failed: ${describeCause(cause)}`,
        fix: "Share continues with the default file name",
      })
    );
  }
  try {
    await Sharing.shareAsync(uri, {
      dialogTitle,
      mimeType: "image/png",
      UTI: "public.png",
    });
  } catch (cause) {
    onDone();
    report(
      createStructuredError({
        status: "recap_story_share_failed",
        message: "Recap story share sheet failed",
        why: `expo-sharing failed: ${describeCause(cause)}`,
        fix: "Tap Share again. If it fails again, restart Pixy",
      })
    );
    return;
  }
  onDone();
  onShared();
};
