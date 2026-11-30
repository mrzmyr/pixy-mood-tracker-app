import ShareIcon from "lucide-react-native/icons/share";
import { Pressable } from "react-native";
import Button from "@/components/button";
import { ButtonIcon, ButtonText } from "@/components/button-content";
import { RADIUS } from "@/constants/radius";
import { t } from "@/lib/translation";
import { StoryText } from "./parts";
import { STORY_PALETTE } from "./theme";
import type { StoryTheme } from "./theme";

/**
 * Share button under every story slide: compact `glass` button, the same
 * button as Helpful and Not Helpful next to it. `prominent`: full-width
 * filled button for the last slide, whose card is made to be shared.
 */
export const StoryShareButton = ({
  theme,
  disabled,
  prominent = false,
  onPress,
}: {
  theme: StoryTheme;
  disabled: boolean;
  prominent?: boolean;
  onPress: () => void;
}) => {
  if (!prominent) {
    return (
      <Button
        type="glass"
        size="compact"
        disabled={disabled}
        onPress={onPress}
        testID="recap-story-share"
      >
        <ButtonIcon icon={ShareIcon} />
        <ButtonText>{t("recaps_story_share")}</ButtonText>
      </Button>
    );
  }
  const palette = STORY_PALETTE[theme];
  // Filled with the text color, label in the slide color.
  const ink = palette.background;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      testID="recap-story-share"
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        minHeight: 52,
        paddingHorizontal: 16,
        alignSelf: "stretch",
        flexGrow: 1,
        borderRadius: RADIUS.full,
        backgroundColor: palette.text,
        opacity: pressed || disabled ? 0.6 : 1,
      })}
    >
      <ShareIcon width={18} height={18} color={ink} />
      <StoryText
        kind="label"
        theme={theme}
        style={{ fontSize: 17, fontWeight: "600", color: ink }}
      >
        {t("recaps_story_share")}
      </StoryText>
    </Pressable>
  );
};
