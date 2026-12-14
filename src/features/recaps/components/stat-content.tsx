import dayjs from "dayjs";
import { View } from "react-native";
import { Body, Secondary } from "@/components/type";
import type { LogItem } from "@/features/logs";
import { getAverageMood } from "@/features/logs";
import useColors from "@/hooks/use-colors";
import { useWeekLocale } from "@/hooks/use-week-locale";
import { t } from "@/lib/translation";
import { useSettings } from "@/state/settings";
import { addDays, daysBetween } from "../days";
import type { DateKey, RecapDay, SummaryCard } from "../types";
import type { Content, Context } from "./card-content";

const useScale = () => {
  const colors = useColors();
  const { settings } = useSettings();
  return colors.scales[settings.scaleType];
};

/**
 * Mood pixel: filled in the mood color, or an outline without a check-in.
 * A gray fill would read as the neutral mood.
 */
const pixelStyle = (
  rating: LogItem["rating"] | undefined,
  scale: ReturnType<typeof useScale>,
  border: string
) =>
  rating
    ? { backgroundColor: scale[rating].background }
    : { borderWidth: 1, borderColor: border };

/** Rounded mood of each day of `history`, by date. */
const getDayRatings = (history: RecapDay[]) => {
  const map = new Map<DateKey, LogItem["rating"]>();
  for (const day of history) {
    const rating = getAverageMood(day.items);
    if (rating) {
      map.set(day.date, rating);
    }
  }
  return map;
};

/**
 * `cells` in rows of 7, the last row padded with `null`. Rows of flex
 * cells, not wrapping percent widths: rounding wraps those at 6.
 */
const toWeeks = <T,>(cells: T[]): (T | null)[][] =>
  Array.from({ length: Math.ceil(cells.length / 7) }, (_, week) =>
    Array.from({ length: 7 }, (__, day) => cells[week * 7 + day] ?? null)
  );

const MONTHS = Array.from({ length: 12 }, (_, index) => index);
const DAYS_OF_MONTH = Array.from({ length: 31 }, (_, index) => index + 1);

/** One column per month, one row per day of the month. */
const YearPixelsBody = ({ context }: { context: Context }) => {
  const colors = useColors();
  const scale = useScale();
  const ratings = getDayRatings(context.history);
  const year = dayjs(context.period.start);
  return (
    <View
      testID="recap-year-pixels"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: "row", gap: 3 }}
    >
      {MONTHS.map((month) => {
        const start = year.month(month).startOf("month");
        return (
          <View key={month} style={{ flex: 1, gap: 3 }}>
            <Secondary
              style={{ textAlign: "center", fontSize: 12, marginBottom: 2 }}
            >
              {start.format("MMM").slice(0, 1)}
            </Secondary>
            {DAYS_OF_MONTH.map((day) => {
              if (day > start.daysInMonth()) {
                return <View key={day} style={{ aspectRatio: 1 }} />;
              }
              const rating = ratings.get(start.date(day).format("YYYY-MM-DD"));
              return (
                <View
                  key={day}
                  style={{
                    aspectRatio: 1,
                    borderRadius: 3,
                    ...pixelStyle(rating, scale, colors.recapCardBorder),
                  }}
                />
              );
            })}
          </View>
        );
      })}
    </View>
  );
};

/** Month name and its days as small mood pixels. */
const MonthPixels = ({
  month,
  label,
  context,
}: {
  month: DateKey;
  label: string;
  context: Context;
}) => {
  const colors = useColors();
  const scale = useScale();
  const weekLocale = useWeekLocale();
  const ratings = getDayRatings(context.history);
  const start = dayjs(month);
  const lead = daysBetween(
    start.locale(weekLocale).startOf("week").format("YYYY-MM-DD"),
    month
  );
  const cells = Array.from(
    { length: lead + start.daysInMonth() },
    (_, index) => index - lead
  );
  return (
    <View style={{ flex: 1, gap: 8 }}>
      <View>
        <Secondary>{label}</Secondary>
        <Body style={{ fontWeight: "600" }}>{start.format("MMMM")}</Body>
      </View>
      <View accessible={false} importantForAccessibility="no-hide-descendants">
        {toWeeks(cells).map((week) => (
          <View key={week[0]} style={{ flexDirection: "row" }}>
            {week.map((offset, day) => {
              const rating =
                offset !== null && offset >= 0
                  ? ratings.get(addDays(month, offset))
                  : undefined;
              return (
                // Day of the week is the identity of a cell in its row.
                // oxlint-disable-next-line react/no-array-index-key -- see comment above.
                <View key={day} style={{ flex: 1, padding: 1.5 }}>
                  {offset !== null && offset >= 0 && (
                    <View
                      style={{
                        aspectRatio: 1,
                        borderRadius: 3,
                        ...pixelStyle(rating, scale, colors.recapCardBorder),
                      }}
                    />
                  )}
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
};

const plain = (title: string, rest: Omit<Content, "title" | "titleLabel">) => ({
  title,
  titleLabel: title,
  ...rest,
});

/** Cards that came from Statistics: year in pixels, best month. */
export const getStatContent = (
  card: SummaryCard,
  context: Context
): Content => {
  switch (card.type) {
    case "year-pixels": {
      return plain(t("recaps_year_pixels_title"), {
        text: t("recaps_year_pixels_text", { count: card.days }),
        body: <YearPixelsBody context={context} />,
      });
    }
    case "best-month": {
      return plain(
        t("recaps_best_month_title", {
          month: dayjs(card.best).format("MMMM"),
        }),
        {
          body: (
            <View style={{ flexDirection: "row", gap: 24 }}>
              <MonthPixels
                month={card.best}
                label={t("recaps_best_month_label")}
                context={context}
              />
              {card.hardest ? (
                <MonthPixels
                  month={card.hardest}
                  label={t("recaps_hardest_month_label")}
                  context={context}
                />
              ) : (
                <View style={{ flex: 1 }} />
              )}
            </View>
          ),
        }
      );
    }
    default: {
      const unknown: never = card;
      return unknown;
    }
  }
};
