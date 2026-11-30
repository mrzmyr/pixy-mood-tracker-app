import { View } from "react-native";
import ThumbsDown from "lucide-react-native/icons/thumbs-down";
import ThumbsUp from "lucide-react-native/icons/thumbs-up";
import Button from "@/components/button";
import { ButtonIcon, ButtonText } from "@/components/button-content";
import { SPACE } from "@/constants/space";
import { t } from "@/lib/translation";
import { StoryText } from "./parts";
import type { StoryTheme } from "./theme";

/**
 * Helpful / Not Helpful for the current slide, same labels as recap cards.
 * Compact `glass` buttons, like Share: Helpful with its label, Not Helpful a
 * thumbs-down circle. After an answer it thanks the user and offers nothing
 * else.
 */
export const StoryFeedback = ({
  theme,
  isAnswered,
  onHelpful,
  onNotHelpful,
}: {
  theme: StoryTheme;
  isAnswered: boolean;
  onHelpful: () => void;
  onNotHelpful: () => void;
}) => {
  if (isAnswered) {
    return (
      <View style={{ minHeight: 44, justifyContent: "center" }}>
        <StoryText
          kind="label"
          theme={theme}
          tone="muted"
          testID="recap-story-feedback-thanks"
        >
          {t("recaps_feedback_thanks")}
        </StoryText>
      </View>
    );
  }
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.sm }}>
      <Button
        type="glass"
        size="compact"
        onPress={onHelpful}
        testID="recap-story-feedback-helpful"
      >
        <ButtonIcon icon={ThumbsUp} />
        <ButtonText>{t("recaps_feedback_helpful")}</ButtonText>
      </Button>
      <Button
        type="glass"
        size="compact"
        iconOnly
        accessibilityLabel={t("recaps_feedback_not_helpful")}
        onPress={onNotHelpful}
        testID="recap-story-feedback-not-helpful"
      >
        <ButtonIcon icon={ThumbsDown} />
      </Button>
    </View>
  );
};
