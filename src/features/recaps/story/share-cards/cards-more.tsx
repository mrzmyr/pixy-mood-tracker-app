import chroma from "chroma-js";
import dayjs from "dayjs";
import MapPin from "lucide-react-native/icons/map-pin";
import Plane from "lucide-react-native/icons/plane";
import { View } from "react-native";
import { t } from "@/lib/translation";
import { getDayRating } from "../../days";
import type { Period } from "../../types";
import { dayRange, monthName } from "../format";
import { MonthGrid } from "../parts";
import { BigNumber, CardMonth, PixelPair, useEyebrow } from "./cards-mood";
import type { ShareCardData } from "./data";
import { CardFrame, CardPixel, CardRow, CardText } from "./parts";
import { useCardEnv, useMoodColor } from "./env";

interface Props<Id extends keyof ShareCardData> {
  data: ShareCardData[Id];
}

/** Shade of the accent for sleep quality 0 (very bad) to 4 (very good). */
const useSleepColor = () => {
  const { look } = useCardEnv();
  return (quality: number) =>
    chroma(look.accent)
      .alpha(0.25 + (0.75 * quality) / 4)
      .css();
};

/** Every night as a column, taller for better sleep. */
export const NightsCard = ({ data }: Props<"nights">) => {
  const { size } = useCardEnv();
  const sleepColor = useSleepColor();
  const gap = 3;
  const width =
    (size.body.width - gap * (data.nights.length - 1)) / data.nights.length;
  const height = size.body.height - 20;
  return (
    <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_nights")}>
      <View
        style={{ flexDirection: "row", alignItems: "flex-end", gap, height }}
      >
        {data.nights.map((night) => (
          <CardPixel
            key={night.date}
            size={width}
            color={
              night.quality === null ? undefined : sleepColor(night.quality)
            }
            style={{
              height:
                night.quality === null
                  ? width
                  : Math.max(width, ((night.quality + 1) / 5) * height),
            }}
          />
        ))}
      </View>
    </CardFrame>
  );
};

/** Nights of good sleep out of nights with sleep. */
export const GoodNightsCard = ({ data }: Props<"good-nights">) => (
  <CardFrame eyebrow={useEyebrow()}>
    <BigNumber
      value={data.count}
      suffix={`/${data.total}`}
      label={t("recaps_share_card_good_nights", { count: data.count })}
    />
  </CardFrame>
);

/** The month in sleep: brighter pixels, better nights. */
export const SleepPixelsCard = ({ data }: Props<"sleep-pixels">) => {
  const { ctx } = useCardEnv();
  const sleepColor = useSleepColor();
  const byDate = new Map(
    data.nights.map((night) => [night.date, night.quality])
  );
  return (
    <CardFrame
      eyebrow={useEyebrow()}
      title={t("recaps_share_card_sleep_pixels", {
        month: monthName(ctx.period.start),
      })}
    >
      <CardMonth
        colorOf={(date) => {
          const quality = byDate.get(date);
          return quality === undefined ? undefined : sleepColor(quality);
        }}
      />
    </CardFrame>
  );
};

/** Mood after good nights next to mood after rough nights. */
export const SleepMoodCard = ({ data }: Props<"sleep-mood">) => (
  <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_sleep_mood")}>
    <PixelPair
      left={{ label: t("recaps_share_card_after_good"), rating: data.good }}
      right={{ label: t("recaps_share_card_after_rough"), rating: data.rough }}
    />
  </CardFrame>
);

/** Up to 5 places, trips first, with their days. */
export const PlacesCard = ({ data }: Props<"places">) => {
  const { look } = useCardEnv();
  return (
    <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_places")}>
      <View style={{ gap: 14 }}>
        {data.places.map((place) => (
          <CardRow
            key={place.name}
            label={place.name}
            value={t("recaps_story_days", { count: place.days })}
            leading={<MapPin width={18} height={18} color={look.accent} />}
          />
        ))}
      </View>
    </CardFrame>
  );
};

/** Longest trip of the month: the city and its days. */
export const TripCard = ({ data }: Props<"trip">) => {
  const { look } = useCardEnv();
  return (
    <CardFrame eyebrow={useEyebrow()}>
      <View style={{ gap: 20 }}>
        <Plane width={72} height={72} color={look.accent} strokeWidth={1.5} />
        <CardText kind="display" numberOfLines={2}>
          {t("recaps_share_card_trip", { city: data.city })}
        </CardText>
        <CardText kind="body" tone="muted">
          {dayRange(data.start, data.end)}
        </CardText>
      </View>
    </CardFrame>
  );
};

const MONTHS = Array.from({ length: 12 }, (_, index) => index);

/** The year as 12 small months, days in their mood colors. */
export const YearSoFarCard = ({ data }: Props<"year-so-far">) => {
  const { look, size, ctx } = useCardEnv();
  const moodColor = useMoodColor();
  const colors = new Map(
    ctx.history.flatMap((day) =>
      day.date.startsWith(`${data.year}-`)
        ? [[day.date, moodColor(getDayRating(day))] as const]
        : []
    )
  );
  // 4 months a row, 7 days each; 3 rows of 6 weeks.
  const columnGap = 10;
  const byWidth = (size.body.width - columnGap * 3 - 4 * 6 * 1.5) / 28;
  const byHeight = (size.body.height - 3 * 18 - 2 * 10 - 3 * 5 * 1.5) / 18;
  const cell = Math.floor(Math.min(byWidth, byHeight));
  return (
    <CardFrame
      eyebrow={String(data.year)}
      title={t("recaps_story_share_heading_coming")}
    >
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          columnGap,
          rowGap: 10,
          justifyContent: "center",
        }}
      >
        {MONTHS.map((month) => {
          const start = dayjs(`${data.year}-01-01`).add(month, "month");
          const period: Period = {
            kind: "month",
            start: start.format("YYYY-MM-DD"),
            end: start.endOf("month").format("YYYY-MM-DD"),
          };
          return (
            <View key={month} style={{ gap: 3 }}>
              <CardText kind="eyebrow" tone="muted" style={{ fontSize: 12 }}>
                {start.format("MMM")}
              </CardText>
              <MonthGrid
                period={period}
                dayColors={colors}
                size={cell}
                gap={1.5}
                empty={look.surface}
              />
            </View>
          );
        })}
      </View>
    </CardFrame>
  );
};

/** Days left in the year. */
export const DaysLeftCard = ({ data }: Props<"days-left">) => (
  <CardFrame eyebrow={String(data.year)}>
    <BigNumber
      value={data.left}
      label={t("recaps_share_card_days_left", {
        count: data.left,
        year: String(data.year),
      })}
    />
  </CardFrame>
);
