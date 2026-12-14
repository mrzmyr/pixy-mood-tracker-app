import { useRouter } from "expo-router";
import Cloud from "lucide-react-native/icons/cloud";
import Download from "lucide-react-native/icons/download";
import Trash from "lucide-react-native/icons/trash";
import Upload from "lucide-react-native/icons/upload";
import {
  SettingsForm,
  SettingsRow,
  SettingsSection,
} from "@/components/settings-form";
import { t } from "@/lib/translation";
import useColors from "@/hooks/use-colors";
import { useBackupProviders } from "@/features/backup";
import { useDatagate } from "../data-gate";

/**
 * Settings > Data: import, export, and deletion of all user data via
 * `useDatagate`. The direct AsyncStorage import is development-only.
 */
export const DataScreen = () => {
  const colors = useColors();
  const iconProps = { width: 20, height: 20, color: colors.menuListItemIcon };
  const router = useRouter();
  const datagate = useDatagate();
  const [backupProvider] = useBackupProviders();

  return (
    <SettingsForm>
      {backupProvider !== undefined && (
        <SettingsSection>
          <SettingsRow
            testID="backup"
            title={t("backup")}
            kind="navigation"
            onPress={() => router.push("/settings/data/backup")}
            icon={<Cloud {...iconProps} />}
          />
        </SettingsSection>
      )}
      <SettingsSection>
        <SettingsRow
          title={t("import")}
          onPress={() => datagate.openImportDialog()}
          icon={<Download {...iconProps} />}
        />
        {__DEV__ && (
          <SettingsRow
            title="Dangerously Import Directly To AsyncStorage"
            onPress={() =>
              datagate.openDangerousImportDirectlyToAsyncStorageDialog()
            }
            icon={<Download {...iconProps} />}
          />
        )}
      </SettingsSection>
      <SettingsSection
        title={t("export")}
        footer={t("data_export_photos_note")}
      >
        <SettingsRow
          testID="export-json"
          title="JSON"
          onPress={() => datagate.openExportDialog({ format: "json" })}
          icon={<Upload {...iconProps} />}
        />
        <SettingsRow
          testID="export-csv"
          title="CSV"
          onPress={() => datagate.openExportDialog({ format: "csv" })}
          icon={<Upload {...iconProps} />}
        />
      </SettingsSection>
      <SettingsSection footer={t("delete_all_data_description")}>
        <SettingsRow
          testID="delete-all-data"
          title={t("delete_all_data_button")}
          kind="destructive"
          onPress={async () => {
            try {
              await datagate.openResetDialog();
            } catch (error) {
              console.log(error);
            }
          }}
          icon={<Trash width={20} height={20} color={colors.danger} />}
        />
      </SettingsSection>
    </SettingsForm>
  );
};
