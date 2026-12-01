import { forwardRef } from "react";
import { TextInput } from "react-native";
import type { TextStyle } from "react-native";

import { getTextStyle } from "@/components/typography";
import useColors from "@/hooks/use-colors";
import noop from "lodash/noop";
import { RADIUS } from "@/constants/radius";
import { SPACE } from "@/constants/space";

const TextAreaComponent = (
  {
    value,
    defaultValue,
    placeholder = "",
    accessibilityLabel,
    testID,
    maxLength = 500,
    autoFocus = false,
    editable,
    hidden = false,
    isOnGroupedPage = false,
    style,
    onChange = noop,
    onBlur,
  }: {
    /** Controlled text. Omit and pass `defaultValue` to let the input own it. */
    value?: string;
    /** Start text of an uncontrolled input. */
    defaultValue?: string;
    placeholder?: string;
    accessibilityLabel?: string;
    testID?: string;
    maxLength?: number;
    autoFocus?: boolean;
    /** `false` blocks typing, for example while voice input writes. */
    editable?: boolean;
    /** Keeps the input and its layout, but draws nothing. */
    hidden?: boolean;
    /** Sits straight on the grouped page `background`, with no row around it. */
    isOnGroupedPage?: boolean;
    style?: TextStyle;
    onChange?: (text: string) => void;
    onBlur?: () => void;
  },
  ref: React.ForwardedRef<TextInput>
) => {
  const colors = useColors();

  return (
    <TextInput
      ref={ref}
      accessibilityLabel={accessibilityLabel || placeholder || undefined}
      testID={testID}
      autoFocus={autoFocus}
      editable={editable}
      multiline
      onChangeText={(text) => {
        const newText = text.slice(0, maxLength);
        onChange(newText);
      }}
      value={value}
      defaultValue={value === undefined ? defaultValue : undefined}
      onBlur={onBlur}
      maxLength={maxLength}
      placeholder={placeholder}
      placeholderTextColor={colors.textInputPlaceholder}
      textAlignVertical="top"
      style={{
        backgroundColor: isOnGroupedPage
          ? colors.textInputGroupedBackground
          : colors.textInputBackground,
        color: colors.textInputText,
        paddingTop: SPACE.lg,
        padding: SPACE.lg,
        ...getTextStyle("copy", 16),
        height: "100%",
        width: "100%",
        borderRadius: RADIUS.lg,
        borderCurve: "continuous",
        ...style,
        ...(hidden && { opacity: 0 }),
      }}
    />
  );
};

/**
 * Multi-line field: notes, messages, comments. Platform field gray, no
 * border, `RADIUS.lg` next to capsule buttons and fields. Single line:
 * `TextField`. `style` sets size; keep fill and radius.
 */
const TextArea = forwardRef(TextAreaComponent);

export default TextArea;
