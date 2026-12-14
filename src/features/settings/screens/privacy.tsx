import * as WebBrowser from "expo-web-browser";
import { ScrollView, View } from "react-native";
import Toggle from "@/components/toggle";
import Markdown from "react-native-markdown-display";
import LinkButton from "@/components/link-button";
import useColors from "@/hooks/use-colors";
import { useScrollBottomPadding } from "@/hooks/use-scroll-bottom-padding";
import { useBackupProviders } from "@/features/backup";
import { useAnalytics } from "@/state/analytics";
import { t } from "@/lib/translation";
import MenuList from "@/components/menu-list";
import MenuListItem from "@/components/menu-list-item";
import { PrivacyCard } from "@/components/privacy-card";
import TextInfo from "@/components/text-info";

/**
 * Settings > Privacy: personal note, privacy summary with the analytics
 * opt-in switch under its section, and a link to the full policy. The backup
 * section shows only while a backup flag of this platform is on.
 */
export const PrivacyScreen = () => {
  const colors = useColors();
  const analytics = useAnalytics();
  const paddingBottom = useScrollBottomPadding(16);
  const hasBackup = useBackupProviders().length > 0;
  const markdownStyle = {
    body: { color: colors.text, fontSize: 16, lineHeight: 24 },
    heading3: {
      fontWeight: "bold" as const,
      fontSize: 21,
      lineHeight: 28,
      marginBottom: 0,
      marginTop: 20,
    },
    list_item: { marginTop: 5, marginLeft: -5 },
    bullet_list: { marginBottom: 10 },
    hr: {
      backgroundColor: colors.text,
      marginTop: 20,
      marginBottom: 20,
      opacity: 0.2,
    },
    em: { color: colors.text, opacity: 0.5, fontStyle: "normal" as const },
  };

  const _handlePressButtonAsync = async () => {
    await WebBrowser.openBrowserAsync("https://pixy.day/privacy", {
      readerMode: true,
    });
    analytics.track("settings:privacy_policy_opened");
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.background,
      }}
    >
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, paddingBottom }}
      >
        <View
          style={{
            paddingBottom: 80,
          }}
        >
          <PrivacyCard style={{ marginBottom: 8 }} />
          <Markdown style={markdownStyle}>{t("privacy_content")}</Markdown>
          <Markdown style={markdownStyle}>
            {t("privacy_behavioral_data_content")}
          </Markdown>

          <MenuList
            style={{
              marginTop: 8,
            }}
          >
            <MenuListItem
              title={t("behavioral_data")}
              iconRight={
                <Toggle
                  accessibilityLabel={t("behavioral_data")}
                  onValueChange={() => {
                    analytics.track("settings:analytics_toggled", {
                      enabled: !analytics.isEnabled,
                    });
                    if (analytics.isEnabled) {
                      analytics.disable();
                    } else {
                      analytics.enable();
                    }
                  }}
                  value={analytics.isEnabled}
                  testID="behavioral-data-enabled"
                />
              }
            />
          </MenuList>
          {hasBackup && (
            <TextInfo>{t("backup_needs_behavioral_data")}</TextInfo>
          )}

          <Markdown style={markdownStyle}>
            {`${t("privacy_people_content")}\n\n${hasBackup ? `${t("privacy_backup_content")}\n\n` : ""}---------\n\n${t("privacy_contact")}`}
          </Markdown>

          <LinkButton
            style={{
              marginTop: 16,
            }}
            onPress={_handlePressButtonAsync}
          >
            {t("privacy_policy")}
          </LinkButton>
        </View>
      </ScrollView>
    </View>
  );
};
