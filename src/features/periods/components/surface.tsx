import type { ReactNode } from "react";
import { View } from "react-native";
import type { ViewStyle } from "react-native";
import { RADIUS } from "@/constants/radius";
import { SPACE } from "@/constants/space";
import useColors from "@/hooks/use-colors";

/** Card surface, same as the recap cards it sits next to. */
export const Surface = ({
  children,
  style,
}: {
  children: ReactNode;
  style?: ViewStyle;
}) => {
  const colors = useColors();
  return (
    <View
      style={{
        padding: SPACE.xl,
        borderRadius: RADIUS.md,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: colors.recapCardBorder,
        backgroundColor: colors.cardBackground,
        boxShadow: colors.recapCardShadow,
        ...style,
      }}
    >
      {children}
    </View>
  );
};
