import { RNHostView, Row } from "@expo/ui";
import { Image } from "@expo/ui/swift-ui";
import {
  accessibilityAddTraits,
  accessibilityElement,
  accessibilityLabel,
  font,
  foregroundStyle,
  opacity,
} from "@expo/ui/swift-ui/modifiers";
import useColors from "@/hooks/use-colors";
import type { SettingsOptionRowProps } from "./types";

/**
 * One choice of a single-choice list in a `SettingsSection`. iOS: trailing
 * checkmark on the selected row. VoiceOver reads `label` and the selected
 * state. Android: [option-row.android.tsx](./option-row.android.tsx).
 */
export const SettingsOptionRow = ({
  label,
  isSelected,
  onPress,
  testID,
  children,
}: SettingsOptionRowProps) => {
  const colors = useColors();

  return (
    <Row
      alignment="center"
      spacing={12}
      onPress={onPress}
      testID={testID}
      modifiers={[
        accessibilityElement("ignore"),
        accessibilityLabel(label),
        accessibilityAddTraits(
          isSelected ? ["isButton", "isSelected"] : ["isButton"]
        ),
      ]}
    >
      <RNHostView matchContents={{ vertical: true }}>{children}</RNHostView>
      {/* Hidden, not removed: content keeps the same width on every row. */}
      <Image
        systemName="checkmark"
        modifiers={[
          font({ size: 17, weight: "semibold" }),
          foregroundStyle(colors.tint),
          opacity(isSelected ? 1 : 0),
        ]}
      />
    </Row>
  );
};
