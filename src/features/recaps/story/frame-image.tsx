import { use, useLayoutEffect, useRef } from "react";
import { Image } from "react-native";
import type { ImageSourcePropType } from "react-native";
import { ImageGateContext } from "./image-gate";

/**
 * React Native `Image`, as the logo: Android Glide in expo-image can decode
 * to hardware bitmaps, which react-native-view-shot rejects. Holds the
 * capture until it loaded or failed.
 */
export const FrameImage = ({
  uri,
  source,
  size,
  height = size,
  radius,
  background,
}: {
  uri?: string;
  /** Bundled image, for example the app icon. Wins over `uri`. */
  source?: ImageSourcePropType;
  /** Width, and height unless `height` is set. */
  size: number;
  height?: number;
  radius: number;
  background: string;
}) => {
  const gate = use(ImageGateContext);
  const isDone = useRef(false);
  // Before the frame's first layout event, so the capture waits.
  useLayoutEffect(() => {
    gate?.add();
  }, [gate]);
  const done = () => {
    if (!isDone.current) {
      isDone.current = true;
      gate?.done();
    }
  };
  return (
    <Image
      source={source ?? { uri }}
      resizeMode="cover"
      onLoadEnd={done}
      onError={done}
      style={{
        width: size,
        height,
        borderRadius: radius,
        backgroundColor: background,
      }}
    />
  );
};
