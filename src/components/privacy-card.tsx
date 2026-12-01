import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { View } from "react-native";
import { Copy, Label } from "@/components/typography";
import { RADIUS } from "@/constants/radius";
import { SPACE } from "@/constants/space";
import useColors from "@/hooks/use-colors";
import { t } from "@/lib/translation";

/**
 * Personal note from the developer on why entries stay private. Shown on the
 * onboarding privacy slide and in Settings > Privacy. `children` render as
 * extra lines below the note.
 */
export const PrivacyCard = ({
  children,
  style,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) => {
  const colors = useColors();

  return (
    <View
      style={[
        {
          padding: SPACE.lg,
          borderRadius: RADIUS.md,
          borderCurve: "continuous",
          borderWidth: 1,
          borderColor: colors.cardBorder,
          backgroundColor: colors.cardBackground,
        },
        style,
      ]}
    >
      <Label
        size={16}
        style={{
          color: colors.onboardingTitle,
          lineHeight: 24,
          fontWeight: "bold",
          marginBottom: SPACE.xs,
        }}
      >
        {t("onboarding_step_5_personal_title")}
      </Label>
      <Copy
        size={14}
        style={{
          color: colors.onboardingListItemText,
          lineHeight: 22,
        }}
      >
        {t("onboarding_step_5_personal_body")}
      </Copy>
      <Copy
        size={14}
        style={{
          color: colors.onboardingListItemText,
          lineHeight: 22,
          marginTop: SPACE.sm,
        }}
      >
        {t("onboarding_step_5_personal_reason")}
      </Copy>
      {children}
    </View>
  );
};
