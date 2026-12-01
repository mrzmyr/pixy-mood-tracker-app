import chroma, { mix } from "chroma-js";
import dayjs from "dayjs";
import { Text, View } from "react-native";
import type { TextStyle } from "react-native";
import { getAverageMood } from "@/features/logs";
import useColors from "@/hooks/use-colors";
import { useWeekLocale } from "@/hooks/use-week-locale";
import { useSettings } from "@/state/settings";
import { addDays, daysBetween } from "../days";
import type { DateKey, Period, RecapDay } from "../types";
import { ORBIT_PALETTE } from "./orbit-palette";
import type { OrbitScheme } from "./orbit-palette";

/** Largest font scale of orbit labels, so names stay below their planet. */
const MAX_FONT_SCALE = 1.3;

/** Label in the orbit palette. */
export const OrbitLabel = ({
  scheme,
  tone = "text",
  style,
  children,
  numberOfLines,
}: {
  scheme: OrbitScheme;
  tone?: "text" | "muted";
  style?: TextStyle;
  children: React.ReactNode;
  numberOfLines?: number;
}) => (
  <Text
    maxFontSizeMultiplier={MAX_FONT_SCALE}
    numberOfLines={numberOfLines}
    style={[
      { fontSize: 13, lineHeight: 17, fontWeight: "600" },
      { color: ORBIT_PALETTE[scheme][tone] },
      style,
    ]}
  >
    {children}
  </Text>
);

/** See-through fill of a mood pixel. */
const glassFill = (color: string) => chroma(color).alpha(0.7).css();

/** Light outline of a `glassFill` pixel: the same hue, near white. */
const glassEdge = (color: string) =>
  mix(color, "#FFFFFF", 0.6).alpha(0.9).css();

/**
 * See-through mood color per day, the rounded mean rating as in the
 * calendar. `edge`: its light outline.
 */
export const useGlassDayColors = (days: RecapDay[], shade: "fill" | "edge") => {
  const colors = useColors();
  const { settings } = useSettings();
  const scale = colors.scales[settings.scaleType];
  const toShade = shade === "fill" ? glassFill : glassEdge;
  const map = new Map<DateKey, string>();
  for (const day of days) {
    const rating = getAverageMood(day.items);
    if (rating) {
      map.set(day.date, toShade(scale[rating].background));
    }
  }
  return map;
};

/** Square day pixel with a 1 pt outline. */
const Pixel = ({
  size,
  color,
  outline,
}: {
  size: number;
  color: string;
  outline: string;
}) => (
  <View
    style={{
      width: size,
      height: size,
      borderRadius: Math.max(3, size * 0.22),
      borderCurve: "continuous",
      backgroundColor: color,
      borderWidth: 1,
      borderColor: outline,
    }}
  />
);

/** Space between a pixel and its highlight ring. */
const RING_GAP = 3;

/** Thin bright ring just outside one pixel. */
const HighlightRing = ({ size, color }: { size: number; color: string }) => (
  <View
    pointerEvents="none"
    testID="month-grid-highlight"
    style={{
      position: "absolute",
      top: -RING_GAP,
      left: -RING_GAP,
      width: size + RING_GAP * 2,
      height: size + RING_GAP * 2,
      borderRadius: Math.max(3, size * 0.22) + RING_GAP,
      borderCurve: "continuous",
      borderWidth: 1.5,
      borderColor: color,
    }}
  />
);

/** Leading empty cells before day 1 for the user's week start. */
const useMonthLead = (start: DateKey) => {
  const weekLocale = useWeekLocale();
  const weekStart = dayjs(start).locale(weekLocale).startOf("week");
  return daysBetween(weekStart.format("YYYY-MM-DD"), start);
};

/**
 * Period as a 7-column calendar of pixels. `isWeekColumns` turns it: one
 * column per week, 7 rows, for periods longer than a month.
 */
export const MonthGrid = ({
  period,
  dayColors,
  dayOutlines,
  size,
  gap,
  empty,
  emptyOutline,
  weekdayColor,
  highlight,
  isWeekColumns,
}: {
  period: Period;
  dayColors: ReadonlyMap<DateKey, string>;
  dayOutlines: ReadonlyMap<DateKey, string>;
  size: number;
  gap: number;
  /** Fill of days without a check-in. */
  empty: string;
  /** Outline of days without a check-in. */
  emptyOutline: string;
  /** Shows weekday initials above the grid in this color. */
  weekdayColor?: string;
  /** Day with a thin bright ring around its pixel, like today. */
  highlight?: { date: DateKey; color: string };
  isWeekColumns: boolean;
}) => {
  const lead = useMonthLead(period.start);
  const count = daysBetween(period.start, period.end) + 1;
  // Lead cells are the days before the 1st, so every cell has a date key.
  const cells = Array.from({ length: lead + count }, (_, index) =>
    addDays(period.start, index - lead)
  );
  return (
    <View
      style={{
        flexDirection: isWeekColumns ? "column" : "row",
        flexWrap: "wrap",
        [isWeekColumns ? "height" : "width"]: size * 7 + gap * 6,
        gap,
      }}
    >
      {weekdayColor !== undefined &&
        !isWeekColumns &&
        cells.slice(0, 7).map((date) => (
          <Text
            key={`weekday-${date}`}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            accessible={false}
            style={{
              width: size,
              textAlign: "center",
              fontSize: 12,
              fontWeight: "600",
              color: weekdayColor,
            }}
          >
            {dayjs(date).format("dd").slice(0, 1)}
          </Text>
        ))}
      {cells.map((date) =>
        date < period.start ? (
          <View key={date} style={{ width: size, height: size }} />
        ) : (
          <View key={date}>
            <Pixel
              size={size}
              color={dayColors.get(date) ?? empty}
              outline={dayOutlines.get(date) ?? emptyOutline}
            />
            {highlight?.date === date && (
              <HighlightRing size={size} color={highlight.color} />
            )}
          </View>
        )
      )}
    </View>
  );
};
