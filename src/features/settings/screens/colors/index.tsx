import { SettingsForm, SettingsSection } from "@/components/settings-form";
import { SettingsOptionRow } from "@/components/settings-form/option-row";
import useHaptics from "@/hooks/use-haptics";
import { t } from "@/lib/translation";
import { useAnalytics } from "@/state/analytics";
import { useSettings } from "@/state/settings";
import type { SettingsState } from "@/state/settings";
import { Scale } from "./scale";

const SCALE_IDS: SettingsState["scaleType"][] = [
  "ColorBrew-RdYlGn",
  "ColorBrew-RdYG",
  "ColorBrew-RdYlGn-old",
];

/**
 * Settings > Colors: pick the mood color scale from a native single-choice
 * list.
 *
 * A tap on a different scale saves it to settings and tracks
 * `settings:scale_changed` once. Scale ids are persisted,
 * so they must stay in sync with the keys in `constants/Colors/Scales.ts`.
 */
export const ColorsScreen = () => {
  const { setSettings, settings } = useSettings();
  const analytics = useAnalytics();
  const haptics = useHaptics();

  const { scaleType } = settings;

  const onSelect = (id: SettingsState["scaleType"]) => {
    haptics.selection();
    if (id === scaleType) {
      return;
    }
    setSettings((currentSettings) => ({ ...currentSettings, scaleType: id }));
    analytics.track("settings:scale_changed", { scale_type: id });
  };

  return (
    <SettingsForm>
      <SettingsSection footer={t("colorblind_disclaimer")}>
        {SCALE_IDS.map((id, index) => (
          <SettingsOptionRow
            key={id}
            label={t("colors_scale_label", { number: index + 1 })}
            isSelected={id === scaleType}
            onPress={() => onSelect(id)}
            testID={`color-scale-${id}`}
          >
            <Scale type={id} />
          </SettingsOptionRow>
        ))}
      </SettingsSection>
    </SettingsForm>
  );
};
