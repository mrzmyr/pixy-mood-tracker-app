import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SlideContext } from "../slides";
import type { ShareCardItem } from "./data";
import { CARD_RATIO } from "./env";
import { ShareCardView } from "./registry";
import { SHARE_CARD_STYLES } from "./styles";

/** Width the cards lay out at before they shrink into the sheet. */
const LAYOUT_WIDTH = 345;
const GAP = 8;

/**
 * Playground sheet for screenshots: every card in one style, or one card in
 * every style. Cards lay out at full size and shrink, so they look as in
 * the story.
 */
export const ShareContactSheet = ({
  ctx,
  cards,
  mode,
  columns = 3,
}: {
  ctx: SlideContext;
  cards: ShareCardItem[];
  mode: { style: number } | { card: number };
  columns?: number;
}) => {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const cell = Math.floor((width - GAP * (columns + 1)) / columns);
  const scale = cell / LAYOUT_WIDTH;
  const tiles =
    "style" in mode
      ? cards.map((item) => ({
          key: item.id,
          item,
          look: SHARE_CARD_STYLES[mode.style] ?? SHARE_CARD_STYLES[0],
        }))
      : SHARE_CARD_STYLES.map((look) => ({
          key: look?.id ?? "",
          item: cards[mode.card] ?? cards[0],
          look,
        }));
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: ctx.isDark ? "#000000" : "#F2F2F7" }}
      contentContainerStyle={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap: GAP,
        padding: GAP,
        paddingTop: insets.top + GAP,
      }}
    >
      {tiles.map(({ key, item, look }) =>
        item && look ? (
          <View key={key} style={{ width: cell, gap: 2 }}>
            <View
              style={{
                width: cell,
                height: cell * CARD_RATIO,
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  width: LAYOUT_WIDTH,
                  transform: [
                    { translateX: (cell - LAYOUT_WIDTH) / 2 },
                    { translateY: (cell - LAYOUT_WIDTH) * CARD_RATIO * 0.5 },
                    { scale },
                  ],
                }}
              >
                <ShareCardView
                  item={item}
                  look={look}
                  width={LAYOUT_WIDTH}
                  ctx={ctx}
                />
              </View>
            </View>
            <Text
              numberOfLines={1}
              style={{
                fontSize: 12,
                color: ctx.isDark ? "#AAAAAA" : "#555555",
              }}
            >
              {`${item.id} · ${look.id}`}
            </Text>
          </View>
        ) : null
      )}
    </ScrollView>
  );
};
