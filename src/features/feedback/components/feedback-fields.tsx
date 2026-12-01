import { Text, View } from "react-native";
import type { TextInput } from "react-native";
import { InlineAlert } from "@/components/inline-alert";
import TextArea from "@/components/text-area";
import { TextField } from "@/components/text-field";
import { Copy } from "@/components/typography";
import useColors from "@/hooks/use-colors";
import { t } from "@/lib/translation";
import type { TranslationKey } from "@/lib/translation";
import type { FeedackType } from "../feedback";
import { SPACE } from "@/constants/space";

const PLACEHOLDER_KEYS: Partial<Record<FeedackType, TranslationKey>> = {
  idea: "feedback_modal_message_placeholder_idea",
};

/**
 * Feedback form fields: intro text, message, optional email, help text,
 * and send error. The screen around it owns the header and the send action.
 */
export const FeedbackFields = ({
  type,
  message,
  email,
  messageRef,
  hasFailed = false,
  onMessageChange,
  onEmailChange,
}: {
  type: FeedackType;
  message: string;
  email: string;
  messageRef?: React.Ref<TextInput>;
  /** Shows the send error under the inputs. Send retries. */
  hasFailed?: boolean;
  onMessageChange: (message: string) => void;
  onEmailChange: (email: string) => void;
}) => {
  const colors = useColors();

  return (
    <View style={{ padding: 16 }}>
      <Copy
        size={14}
        style={{
          marginTop: 4,
          marginBottom: 24,
          color: colors.textSecondary,
          lineHeight: 20,
          paddingHorizontal: SPACE.lg,
        }}
      >
        {t("feedback_modal_description")}
      </Copy>
      <TextArea
        ref={messageRef}
        testID="feedback-modal-message"
        isOnGroupedPage
        style={{ height: 200 }}
        value={message}
        onChange={onMessageChange}
        placeholder={t(
          PLACEHOLDER_KEYS[type] ?? "feedback_modal_message_placeholder"
        )}
      />
      <View style={{ marginTop: 8 }}>
        <TextField
          testID="feedback-modal-email"
          isOnGroupedPage
          autoComplete="email"
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={onEmailChange}
          placeholder={t("feedback_modal_email_placeholder")}
        />
      </View>
      <Text
        style={{
          fontSize: 14,
          color: colors.textSecondary,
          padding: SPACE.lg,
          paddingTop: 0,
          marginTop: 8,
        }}
      >
        {t("feedback_modal_help")}
      </Text>
      {hasFailed && (
        <InlineAlert
          testID="feedback-modal-error"
          message={t("feedback_modal_error")}
          style={{ marginTop: 8 }}
        />
      )}
    </View>
  );
};
