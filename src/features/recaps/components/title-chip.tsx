import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { getTypeMetrics } from "@/components/type-metrics";
import { RADIUS } from "@/constants/radius";
import useColors from "@/hooks/use-colors";
import type { Tag } from "@/features/tags";

const TagDot = ({ tag }: { tag: Tag }) => {
  const colors = useColors();
  return (
    <View
      style={{
        width: 8,
        height: 8,
        borderRadius: RADIUS.full,
        backgroundColor: colors.tags[tag.color]?.dot,
      }}
    />
  );
};

/**
 * Tag in a card row or list: gray chip at body size. Replaces the colored
 * check-in tag, which competes with the chart colors on a white card.
 */
export const RowChip = ({
  marker,
  label,
}: {
  marker: ReactNode;
  label: string;
}) => {
  const colors = useColors();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        flexShrink: 1,
        gap: 8,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: RADIUS.sm,
        borderCurve: "continuous",
        backgroundColor: colors.recapMutedBackground,
      }}
    >
      {marker}
      <Text
        numberOfLines={1}
        style={{
          ...getTypeMetrics().secondary,
          flexShrink: 1,
          color: colors.text,
        }}
      >
        {label}
      </Text>
    </View>
  );
};

/** Tag as a gray row chip with its color dot. */
export const RowTagChip = ({ tag }: { tag: Tag }) => (
  <RowChip marker={<TagDot tag={tag} />} label={tag.title} />
);
