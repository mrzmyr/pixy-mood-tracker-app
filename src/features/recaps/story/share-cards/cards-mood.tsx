import dayjs from "dayjs";
import Moon from "lucide-react-native/icons/moon";
import SunMedium from "lucide-react-native/icons/sun-medium";
import Sunrise from "lucide-react-native/icons/sunrise";
import Sunset from "lucide-react-native/icons/sunset";
import { View } from "react-native";
import { RATING_MAPPING } from "@/constants/ratings";
import { useWeekLocale } from "@/hooks/use-week-locale";
import { getRatingLabel } from "@/lib/rating-label";
import { getLocale, t } from "@/lib/translation";
import { getDayRating } from "../../days";
import { dayRange, monthName, monthYear, weekdayDay } from "../format";
import { MonthGrid } from "../parts";
import type { ShareCardData } from "./data";
import { CardBar, CardFrame, CardPixel, CardRow, CardText } from "./parts";
import { useCardEnv, useMoodColor } from "./env";

interface Props<Id extends keyof ShareCardData> {
  data: ShareCardData[Id];
}

const GRID_GAP = 6;

/** "November 2026", above most cards. */
export const useEyebrow = () => monthYear(useCardEnv().ctx.period.start);

/** Weekday name of dayjs weekday `index` (Sunday 0). */
const weekdayName = (index: number, format: "long" | "narrow") =>
  new Intl.DateTimeFormat(getLocale(), { weekday: format }).format(
    // 2023-01-01 was a Sunday.
    dayjs("2023-01-01").add(index, "day").toDate()
  );

/**
 * Month of pixels sized to the card body. `render` replaces a day, for
 * example with a photo. `colorOf` colors the rest; empty days stay surface.
 */
export const CardMonth = ({
  colorOf,
  render,
  hasWeekdays = true,
}: {
  colorOf: (date: string) => string | null | undefined;
  render?: (date: string, size: number) => React.ReactNode | null;
  hasWeekdays?: boolean;
}) => {
  const { look, size, ctx } = useCardEnv();
  const rows = 6;
  const byWidth = (size.body.width - GRID_GAP * 6) / 7;
  const byHeight =
    (size.body.height - GRID_GAP * (rows - 1) - (hasWeekdays ? 22 : 0)) / rows;
  const cell = Math.floor(Math.min(byWidth, byHeight));
  return (
    <View style={{ alignItems: "center" }}>
      <MonthGrid
        period={ctx.period}
        dayColors={new Map()}
        size={cell}
        gap={GRID_GAP}
        empty={look.surface}
        weekdayColor={hasWeekdays ? look.muted : undefined}
        render={(date) =>
          render?.(date, cell) ?? (
            <CardPixel size={cell} color={colorOf(date) ?? undefined} />
          )
        }
      />
    </View>
  );
};

/** Mood color per day of the period. */
export const useDayMood = () => {
  const { ctx } = useCardEnv();
  const moodColor = useMoodColor();
  const byDate = new Map(
    ctx.days.map((day) => [day.date, moodColor(getDayRating(day))])
  );
  return (date: string) => byDate.get(date);
};

/** The first card, as before: "My November" over the month of pixels. */
export const PixelsCard = () => {
  const { ctx } = useCardEnv();
  const colorOf = useDayMood();
  return (
    <CardFrame
      eyebrow={dayjs(ctx.period.start).format("YYYY")}
      title={t("recaps_story_share_title", {
        month: monthName(ctx.period.start),
      })}
    >
      <CardMonth colorOf={colorOf} />
    </CardFrame>
  );
};

/** Days per mood, worst to best: a column each, the count below. */
export const MoodMixCard = ({ data }: Props<"mood-mix">) => {
  const { size } = useCardEnv();
  const moodColor = useMoodColor();
  const top = Math.max(...data.counts.map((row) => row.days), 1);
  const height = size.body.height - 40;
  return (
    <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_mood_mix")}>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}>
        {[...data.counts].reverse().map((row) => (
          <View key={row.rating} style={{ flex: 1, gap: 8 }}>
            <View style={{ height, justifyContent: "flex-end" }}>
              <CardPixel
                size={0}
                color={moodColor(RATING_MAPPING[row.rating])}
                style={{
                  width: "100%",
                  height: Math.max(6, (row.days / top) * height),
                }}
              />
            </View>
            <CardText kind="label" tone="muted" style={{ textAlign: "center" }}>
              {row.days}
            </CardText>
          </View>
        ))}
      </View>
    </CardFrame>
  );
};

/** Share of good days as one huge number. */
export const GoodShareCard = ({ data }: Props<"good-share">) => (
  <CardFrame eyebrow={useEyebrow()}>
    <CardText kind="huge" numberOfLines={1}>
      {`${data.percent}%`}
    </CardText>
    <CardText kind="title">{t("recaps_share_card_good_share")}</CardText>
  </CardFrame>
);

/** Every day of the month as a column, taller for lighter days. */
export const DayByDayCard = ({ data }: Props<"day-by-day">) => {
  const { size } = useCardEnv();
  const moodColor = useMoodColor();
  const gap = 3;
  const width =
    (size.body.width - gap * (data.days.length - 1)) / data.days.length;
  const height = size.body.height - 20;
  return (
    <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_day_by_day")}>
      <View
        style={{ flexDirection: "row", alignItems: "flex-end", gap, height }}
      >
        {data.days.map((day) => (
          <CardPixel
            key={day.date}
            size={width}
            color={day.rating === null ? undefined : moodColor(day.rating)}
            style={{
              height:
                day.rating === null
                  ? width
                  : Math.max(width, ((day.rating + 1) / 7) * height),
            }}
          />
        ))}
      </View>
    </CardFrame>
  );
};

/** Mean mood of the month as one word over its color. */
export const MonthFeltCard = ({ data }: Props<"month-felt">) => {
  const moodColor = useMoodColor();
  return (
    <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_felt")}>
      <View style={{ gap: 20 }}>
        <CardPixel size={120} color={moodColor(RATING_MAPPING[data.rating])} />
        <CardText kind="display" numberOfLines={1}>
          {getRatingLabel(data.rating)}
        </CardText>
      </View>
    </CardFrame>
  );
};

/** Best day: its date and a big pixel. */
export const BestDayCard = ({ data }: Props<"best-day">) => {
  const colorOf = useDayMood();
  return (
    <CardFrame
      eyebrow={useEyebrow()}
      title={t("recaps_story_share_heading_best")}
    >
      <View style={{ gap: 20 }}>
        <CardPixel size={140} color={colorOf(data.date)} />
        <CardText kind="display" numberOfLines={2}>
          {weekdayDay(data.date)}
        </CardText>
      </View>
    </CardFrame>
  );
};

/** The 3 brightest days, one row each. */
export const BrightestCard = ({ data }: Props<"brightest">) => {
  const colorOf = useDayMood();
  return (
    <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_brightest")}>
      <View style={{ gap: 18 }}>
        {data.dates.map((date, index) => (
          <View
            key={date}
            style={{ flexDirection: "row", alignItems: "center", gap: 16 }}
          >
            <CardText kind="display" tone="muted" style={{ width: 36 }}>
              {index + 1}
            </CardText>
            <CardPixel size={52} color={colorOf(date)} />
            <CardText kind="body" numberOfLines={1} style={{ flexShrink: 1 }}>
              {weekdayDay(date)}
            </CardText>
          </View>
        ))}
      </View>
    </CardFrame>
  );
};

/** Mean mood per weekday, in the user's week order. */
export const WeekCard = ({ data }: Props<"week">) => {
  const { size } = useCardEnv();
  const moodColor = useMoodColor();
  const start = dayjs().locale(useWeekLocale()).startOf("week").day();
  const order = Array.from({ length: 7 }, (_, index) => (start + index) % 7);
  const height = size.body.height - 30;
  return (
    <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_week")}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {order.map((weekday) => {
          const rating = data.ratings[weekday] ?? null;
          return (
            <View key={weekday} style={{ flex: 1, gap: 8 }}>
              <View style={{ height, justifyContent: "flex-end" }}>
                <CardPixel
                  size={0}
                  color={rating === null ? undefined : moodColor(rating)}
                  style={{
                    width: "100%",
                    height:
                      rating === null
                        ? 8
                        : Math.max(8, ((rating + 1) / 7) * height),
                  }}
                />
              </View>
              <CardText
                kind="label"
                tone="muted"
                style={{ textAlign: "center" }}
              >
                {weekdayName(weekday, "narrow")}
              </CardText>
            </View>
          );
        })}
      </View>
    </CardFrame>
  );
};

/** Weekday with the lightest mean mood, named big. */
export const BestWeekdayCard = ({ data }: Props<"best-weekday">) => {
  const moodColor = useMoodColor();
  return (
    <CardFrame
      eyebrow={useEyebrow()}
      title={t("recaps_share_card_best_weekday")}
    >
      <View style={{ gap: 20 }}>
        <CardPixel size={96} color={moodColor(data.rating)} />
        <CardText kind="display" numberOfLines={1}>
          {weekdayName(data.weekday, "long")}
        </CardText>
      </View>
    </CardFrame>
  );
};

/** Two big pixels side by side, each with its label. */
export const PixelPair = ({
  left,
  right,
}: {
  left: { label: string; rating: number };
  right: { label: string; rating: number };
}) => {
  const { size } = useCardEnv();
  const moodColor = useMoodColor();
  const cell = Math.floor((size.body.width - 20) / 2);
  return (
    <View style={{ flexDirection: "row", gap: 20 }}>
      {[left, right].map((side) => (
        <View key={side.label} style={{ gap: 12 }}>
          <CardPixel size={cell} color={moodColor(side.rating)} />
          <CardText kind="body" numberOfLines={1}>
            {side.label}
          </CardText>
        </View>
      ))}
    </View>
  );
};

/** Mean mood on weekdays next to the weekend. */
export const WeekendCard = ({ data }: Props<"weekend">) => (
  <CardFrame eyebrow={useEyebrow()}>
    <PixelPair
      left={{ label: t("recaps_share_card_weekdays"), rating: data.weekdays }}
      right={{ label: t("recaps_share_card_weekend"), rating: data.weekend }}
    />
  </CardFrame>
);

/** Mean mood of the first half next to the second. */
export const HalvesCard = ({ data }: Props<"halves">) => (
  <CardFrame eyebrow={useEyebrow()}>
    <PixelPair
      left={{ label: t("recaps_share_card_first_half"), rating: data.first }}
      right={{ label: t("recaps_share_card_second_half"), rating: data.second }}
    />
  </CardFrame>
);

/** Huge number, a label, and a line below. */
export const BigNumber = ({
  value,
  suffix,
  label,
  detail,
}: {
  value: number;
  suffix?: string;
  label: string;
  detail?: string;
}) => (
  <View>
    <View style={{ flexDirection: "row", alignItems: "baseline" }}>
      <CardText kind="huge" tone="accent" numberOfLines={1}>
        {value}
      </CardText>
      {suffix !== undefined && (
        <CardText kind="display" tone="muted">
          {suffix}
        </CardText>
      )}
    </View>
    <CardText kind="title">{label}</CardText>
    {detail !== undefined && (
      <CardText kind="body" tone="muted" style={{ marginTop: 6 }}>
        {detail}
      </CardText>
    )}
  </View>
);

/** Longest run of days in a row with a check-in. */
export const StreakCard = ({ data }: Props<"streak">) => (
  <CardFrame eyebrow={useEyebrow()}>
    <BigNumber
      value={data.count}
      label={t("recaps_share_card_streak", { count: data.count })}
      detail={dayRange(data.start, data.end)}
    />
  </CardFrame>
);

/** Days with a check-in out of the days of the month. */
export const DaysCheckedCard = ({ data }: Props<"days-checked">) => (
  <CardFrame eyebrow={useEyebrow()}>
    <BigNumber
      value={data.count}
      suffix={`/${data.total}`}
      label={t("recaps_share_card_days_checked")}
    />
  </CardFrame>
);

/** Number of check-ins in the month. */
export const CheckInsCard = ({ data }: Props<"check-ins">) => (
  <CardFrame eyebrow={useEyebrow()}>
    <BigNumber
      value={data.count}
      label={t("recaps_share_card_check_ins", { count: data.count })}
    />
  </CardFrame>
);

const SLOT = {
  morning: { Icon: Sunrise, key: "recaps_share_card_slot_morning" },
  afternoon: { Icon: SunMedium, key: "recaps_share_card_slot_afternoon" },
  evening: { Icon: Sunset, key: "recaps_share_card_slot_evening" },
  night: { Icon: Moon, key: "recaps_share_card_slot_night" },
} as const;

/** When most check-ins happened: morning, afternoon, evening, or night. */
export const DaySlotCard = ({ data }: Props<"day-slot">) => {
  const { look } = useCardEnv();
  const { Icon, key } = SLOT[data.slot];
  return (
    <CardFrame eyebrow={useEyebrow()}>
      <View style={{ gap: 24 }}>
        <Icon width={88} height={88} color={look.accent} strokeWidth={1.5} />
        <CardText kind="display">{t(key)}</CardText>
      </View>
    </CardFrame>
  );
};

/** The month in counts, like a receipt. */
export const NumbersCard = ({ data }: Props<"numbers">) => {
  const { look } = useCardEnv();
  const rows = [
    {
      label: t("recaps_share_card_days", { count: data.days }),
      value: data.days,
    },
    {
      label: t("recaps_share_card_check_ins", { count: data.checkIns }),
      value: data.checkIns,
    },
    {
      label: t("recaps_share_card_photos", { count: data.photos }),
      value: data.photos,
    },
    { label: t("tags"), value: data.tags },
    { label: t("people"), value: data.people },
    { label: t("emotions"), value: data.emotions },
  ].filter((row) => row.value > 0);
  const top = Math.max(...rows.map((row) => row.value), 1);
  return (
    <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_numbers")}>
      <View style={{ gap: 12 }}>
        {rows.map((row) => (
          <View key={row.label} style={{ gap: 6 }}>
            <CardRow label={row.label} value={String(row.value)} />
            <CardBar share={row.value / top} color={look.accent} height={6} />
          </View>
        ))}
      </View>
    </CardFrame>
  );
};
