import { Platform, StyleSheet, View } from "react-native";
import { FullWindowOverlay } from "react-native-screens";
import { endRecapCloseBurst, useRecapCloseBurst } from "./close-confetti";
import { TapConfetti } from "./tap-confetti";

/** Draws the pop of `celebrateRecapClose` above every screen. Takes no taps. */
export const RecapCloseConfettiHost = () => {
  const burst = useRecapCloseBurst();
  if (!burst) {
    return null;
  }
  const layer = (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <TapConfetti
        key={burst.id}
        x={burst.x}
        y={burst.y}
        kind="pop"
        onEnd={() => endRecapCloseBurst(burst.id)}
      />
    </View>
  );
  return Platform.OS === "ios" ? (
    <FullWindowOverlay>{layer}</FullWindowOverlay>
  ) : (
    layer
  );
};
