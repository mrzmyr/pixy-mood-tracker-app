import { useMaterialColors } from "@expo/ui/jetpack-compose";
import { semantics } from "@expo/ui/jetpack-compose/modifiers";
import type { ModifierConfig } from "@expo/ui/jetpack-compose/modifiers";
import type { UniversalTextStyle } from "@expo/ui";
import { useColorScheme } from "react-native";
import type {
  SecondaryText,
  SettingsRowProps,
  SwitchPlatformProps,
} from "./types";

/**
 * Android details for the Material 3 list. iOS:
 * [platform.ts](./platform.ts).
 */

/** The `style.backgroundColor` already paints the list. */
export const formModifiers: ModifierConfig[] = [];

/** Fixed Material 3 palette for switches and surfaces. */
export { MATERIAL_SEED_COLOR as hostSeedColor } from "@/constants/colors";

/**
 * Compose shows the title as its own text, so the switch gets the title as
 * its TalkBack name.
 */
export const switchProps = (label: string): SwitchPlatformProps => ({
  modifiers: [semantics({ contentDescription: label })],
});

/** Visible switch title. */
export const switchTitleModifiers: ModifierConfig[] = [];

/** `clickable` already gives TalkBack the tap action. */
export const pressableRowModifiers = (
  _kind: NonNullable<SettingsRowProps["kind"]>
): ModifierConfig[] => [];

/** Destructive rows: start-aligned title after the icon, like other rows. */
export const DESTRUCTIVE_ROW_CENTERED = false;

/** Status text: Material on-surface-variant color. */
export const useSecondaryText = (): SecondaryText => {
  const colors = useMaterialColors();
  return { textStyle: { color: colors.onSurfaceVariant } };
};

/** Section footer: Material supporting text. */
export const useFooterTextStyle = (): UniversalTextStyle | undefined => {
  const colors = useMaterialColors();
  return { color: colors.onSurfaceVariant, fontSize: 14 };
};

/**
 * Host theme: the app color scheme. Without it Compose keeps the scheme it
 * started with, so default text stays light or dark after a theme change.
 */
export const useHostColorScheme = () => useColorScheme() ?? undefined;
