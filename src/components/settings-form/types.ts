import type { SwitchProps, UniversalTextStyle } from "@expo/ui";
import type { ReactElement, ReactNode } from "react";

/** One group of rows. Must be a direct child of `SettingsForm`. */
export interface SettingsSectionProps {
  /** Short heading above the rows. */
  title?: string;
  /** Help text under the rows. */
  footer?: string;
  children?: ReactNode;
}

/** On/off row. `label` is the visible title and the screen reader name. */
export interface SettingsSwitchProps {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
  /** React Native icon, 20 px, before the label. */
  icon?: ReactElement;
}

/**
 * Text row. `kind`: `navigation` opens another page (iOS chevron), `button`
 * runs an action, `link` leaves the app, `destructive` deletes or resets:
 * danger color, centered without icon on iOS, icon kept on Android.
 */
export interface SettingsRowProps {
  title: string;
  /** Status text at the trailing edge, such as "On". */
  value?: string;
  onPress?: () => void;
  kind?: "navigation" | "button" | "link" | "destructive";
  testID?: string;
  /** React Native icon, 20 px, before the title. */
  icon?: ReactElement;
  /** React Native control at the trailing edge, such as a time picker. */
  accessory?: ReactElement;
}

/** SwiftUI or Compose modifier list. */
type Modifiers = NonNullable<SwitchProps["modifiers"]>;

/** Platform props for the native switch: screen reader name and modifiers. */
export interface SwitchPlatformProps {
  label?: string;
  modifiers: Modifiers;
}

/** Platform styling for secondary text. */
export interface SecondaryText {
  textStyle?: UniversalTextStyle;
  modifiers?: Modifiers;
}

/** One choice of a single-choice list. */
export interface SettingsOptionRowProps {
  /** Screen reader name of the choice. */
  label: string;
  isSelected: boolean;
  onPress: () => void;
  testID?: string;
  /** React Native content of the row, such as a color preview. */
  children: ReactElement;
}
