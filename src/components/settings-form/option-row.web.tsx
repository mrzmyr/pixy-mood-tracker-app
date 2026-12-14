import { Pressable, View } from "react-native";
import Check from "lucide-react-native/icons/check";
import useColors from "@/hooks/use-colors";
import { SPACE } from "@/constants/space";
import type { SettingsOptionRowProps } from "./types";

/** Web build of the option row: `@expo/ui` has no web module. */
export const SettingsOptionRow = ({
  label,
  isSelected,
  onPress,
  testID,
  children,
}: SettingsOptionRowProps) => {
  const colors = useColors();

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: isSelected }}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: SPACE.md,
        padding: SPACE.lg,
        backgroundColor: colors.menuListItemBackground,
      }}
    >
      <View style={{ flex: 1 }}>{children}</View>
      <Check
        size={20}
        color={colors.tint}
        style={{ opacity: isSelected ? 1 : 0 }}
      />
    </Pressable>
  );
};
