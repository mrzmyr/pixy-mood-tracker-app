import { RNHostView, Row } from "@expo/ui";
import { RadioButton } from "@expo/ui/jetpack-compose";
import {
  selectable,
  semantics,
  weight,
} from "@expo/ui/jetpack-compose/modifiers";
import type { SettingsOptionRowProps } from "./types";

/**
 * One choice of a single-choice list: Material radio button before the
 * content. The whole row selects. TalkBack reads `label` as a radio
 * button. iOS: [option-row.tsx](./option-row.tsx).
 */
export const SettingsOptionRow = ({
  label,
  isSelected,
  onPress,
  testID,
  children,
}: SettingsOptionRowProps) => (
  <Row
    alignment="center"
    spacing={16}
    testID={testID}
    modifiers={[
      selectable(isSelected, onPress, "radioButton"),
      semantics({ contentDescription: label }),
    ]}
  >
    <RadioButton selected={isSelected} />
    <RNHostView matchContents={{ vertical: true }} modifiers={[weight(1)]}>
      {children}
    </RNHostView>
  </Row>
);
