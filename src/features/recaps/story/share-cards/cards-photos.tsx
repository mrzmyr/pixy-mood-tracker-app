import { View } from "react-native";
import { RADIUS } from "@/constants/radius";
import { t } from "@/lib/translation";
import { monthName, shortDay, weekdayDay } from "../format";
import type { StoryPhoto } from "../types";
import { CardMonth, useDayMood, useEyebrow } from "./cards-mood";
import type { ShareCardData } from "./data";
import { CardFrame, CardPhoto, CardText } from "./parts";
import { useCardEnv } from "./env";

interface Props<Id extends keyof ShareCardData> {
  data: ShareCardData[Id];
}

const GAP = 8;

const useMonthTitle = () =>
  t("recaps_story_share_title", {
    month: monthName(useCardEnv().ctx.period.start),
  });

/** Photo per date, first one wins. */
const byDate = (photos: StoryPhoto[]) => {
  const map = new Map<string, StoryPhoto>();
  for (const item of photos) {
    if (!map.has(item.date)) {
      map.set(item.date, item);
    }
  }
  return map;
};

/** The cover's calendar: mood pixels, bright days with a photo show it. */
export const PixelsPhotosCard = ({ data }: Props<"pixels-photos">) => {
  const colorOf = useDayMood();
  const photos = byDate(data.photos);
  return (
    <CardFrame
      eyebrow={useEyebrow()}
      title={t("recaps_story_share_heading_cover")}
    >
      <CardMonth
        colorOf={colorOf}
        render={(date, size) => {
          const item = photos.get(date);
          return item ? <CardPhoto photo={item.photo} width={size} /> : null;
        }}
      />
    </CardFrame>
  );
};

/** One photo filling the card. */
export const PhotoHeroCard = ({ data }: Props<"photo-hero">) => {
  const { size } = useCardEnv();
  return (
    <CardFrame eyebrow={useEyebrow()} title={useMonthTitle()}>
      <CardPhoto
        photo={data.photo.photo}
        width={size.body.width}
        height={size.body.height}
      />
    </CardFrame>
  );
};

/** 3 tall photos side by side. */
export const PhotoTrioCard = ({ data }: Props<"photo-trio">) => {
  const { size } = useCardEnv();
  const width = Math.floor((size.body.width - GAP * 2) / 3);
  return (
    <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_moments")}>
      <View style={{ flexDirection: "row", gap: GAP }}>
        {data.photos.map((item) => (
          <CardPhoto
            key={item.photo.id}
            photo={item.photo}
            width={width}
            height={size.body.height}
          />
        ))}
      </View>
    </CardFrame>
  );
};

/** Square photo grid with `columns` columns, sized to the body. */
const PhotoGrid = ({
  photos,
  columns,
  gap = GAP,
}: {
  photos: StoryPhoto[];
  columns: number;
  gap?: number;
}) => {
  const { size } = useCardEnv();
  const rows = Math.ceil(photos.length / columns);
  const cell = Math.floor(
    Math.min(
      (size.body.width - gap * (columns - 1)) / columns,
      (size.body.height - gap * (rows - 1)) / rows
    )
  );
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap,
        width: cell * columns + gap * (columns - 1),
        alignSelf: "center",
      }}
    >
      {photos.map((item) => (
        <CardPhoto key={item.photo.id} photo={item.photo} width={cell} />
      ))}
    </View>
  );
};

/** 4 photos in a square grid. */
export const PhotoGridCard = ({ data }: Props<"photo-grid">) => (
  <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_snapshots")}>
    <PhotoGrid photos={data.photos} columns={2} />
  </CardFrame>
);

/** 9 photos in a tight 3 by 3 grid, no title. */
export const PhotoMosaicCard = ({ data }: Props<"photo-mosaic">) => (
  <CardFrame eyebrow={useEyebrow()}>
    <PhotoGrid photos={data.photos} columns={3} gap={4} />
  </CardFrame>
);

const HOLES = Array.from({ length: 10 }, (_, index) => index);

/** Sprocket holes along a film strip. */
const FilmHoles = () => {
  const { look } = useCardEnv();
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      {HOLES.map((hole) => (
        <View
          key={hole}
          style={{
            width: 10,
            height: 6,
            borderRadius: 2,
            backgroundColor: look.background[0],
          }}
        />
      ))}
    </View>
  );
};

/** 4 photos on a film strip, each with its day. */
export const PhotoFilmCard = ({ data }: Props<"photo-film">) => {
  const { size, ctx } = useCardEnv();
  const frame = Math.floor((size.body.width - 16 - GAP * 3) / 4);
  return (
    <CardFrame
      eyebrow={useEyebrow()}
      title={t("recaps_share_card_scenes", {
        month: monthName(ctx.period.start),
      })}
    >
      <View
        style={{
          backgroundColor: "#111111",
          padding: 8,
          gap: 8,
          borderRadius: RADIUS.xs,
        }}
      >
        <FilmHoles />
        <View style={{ flexDirection: "row", gap: GAP }}>
          {data.photos.map((item) => (
            <CardPhoto
              key={item.photo.id}
              photo={item.photo}
              width={frame}
              height={Math.round(frame * 1.4)}
              radius={2}
            />
          ))}
        </View>
        <FilmHoles />
      </View>
      <View style={{ flexDirection: "row", gap: GAP, marginTop: 10 }}>
        {data.photos.map((item) => (
          <View key={item.photo.id} style={{ width: frame + 2 }}>
            <CardText kind="label" tone="muted" numberOfLines={1}>
              {shortDay(item.date)}
            </CardText>
          </View>
        ))}
      </View>
    </CardFrame>
  );
};

/** One photo in a white instant-photo frame, its day written below. */
export const PhotoPolaroidCard = ({ data }: Props<"photo-polaroid">) => {
  const { size } = useCardEnv();
  const photo = Math.min(size.body.width - 60, size.body.height - 84);
  return (
    <CardFrame eyebrow={useEyebrow()} bodyStyle={{ alignItems: "center" }}>
      <View
        style={{
          backgroundColor: "#FFFFFF",
          padding: 12,
          paddingBottom: 14,
          gap: 10,
          transform: [{ rotate: "-3deg" }],
          boxShadow: "0 8px 24px rgba(0,0,0,0.18)",
        }}
      >
        <CardPhoto photo={data.photo.photo} width={photo} radius={0} />
        <CardText kind="body" style={{ color: "#222222" }} numberOfLines={1}>
          {weekdayDay(data.photo.date)}
        </CardText>
      </View>
    </CardFrame>
  );
};

/** The best day's photo with its date. */
export const BestDayPhotoCard = ({ data }: Props<"best-day-photo">) => {
  const { size } = useCardEnv();
  return (
    <CardFrame
      eyebrow={weekdayDay(data.date)}
      title={t("recaps_story_share_heading_best")}
    >
      <CardPhoto
        photo={data.photo.photo}
        width={size.body.width}
        height={size.body.height}
      />
    </CardFrame>
  );
};

/** Tilt of the 3 fanned photos, left to right. */
const FAN_ANGLES = [-10, 0, 10];

/** Photo count with 3 photos fanned out. */
export const PhotoCountCard = ({ data }: Props<"photo-count">) => {
  const { size } = useCardEnv();
  const photo = Math.round(size.body.height * 0.5);
  return (
    <CardFrame eyebrow={useEyebrow()}>
      <View style={{ height: photo + 20, alignItems: "center" }}>
        {data.photos.map((item, index) => (
          <View
            key={item.photo.id}
            style={{
              position: "absolute",
              left:
                size.body.width / 2 - photo / 2 + (index - 1) * photo * 0.45,
              top: index === 1 ? 0 : 12,
              transform: [{ rotate: `${FAN_ANGLES[index] ?? 0}deg` }],
              boxShadow: "0 6px 18px rgba(0,0,0,0.2)",
            }}
          >
            <CardPhoto photo={item.photo} width={photo} />
          </View>
        ))}
      </View>
      <CardText kind="display" numberOfLines={1} style={{ marginTop: 16 }}>
        {t("recaps_share_card_photos_count", { count: data.count })}
      </CardText>
    </CardFrame>
  );
};

/** Days without a photo stay the empty surface. */
const noColor = () => null;

/** Calendar of photo days only: photos on their days, other days faint. */
export const PhotoCalendarCard = ({ data }: Props<"photo-calendar">) => {
  const photos = byDate(data.photos);
  return (
    <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_in_photos")}>
      <CardMonth
        colorOf={noColor}
        render={(date, size) => {
          const item = photos.get(date);
          return item ? <CardPhoto photo={item.photo} width={size} /> : null;
        }}
      />
    </CardFrame>
  );
};

/** Photos framed in the mood color of their day. */
export const PhotoMoodsCard = ({ data }: Props<"photo-moods">) => {
  const { size } = useCardEnv();
  const colorOf = useDayMood();
  const border = 5;
  const cell = Math.floor(
    Math.min((size.body.width - GAP * 2) / 3, (size.body.height - GAP) / 2)
  );
  return (
    <CardFrame
      eyebrow={useEyebrow()}
      title={t("recaps_share_card_moments_moods")}
    >
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: GAP,
          width: cell * 3 + GAP * 2,
          alignSelf: "center",
        }}
      >
        {data.photos.map((item) => (
          <View
            key={item.photo.id}
            style={{
              padding: border,
              borderRadius: RADIUS.md,
              backgroundColor: colorOf(item.date),
            }}
          >
            <CardPhoto
              photo={item.photo}
              width={cell - border * 2}
              radius={8}
            />
          </View>
        ))}
      </View>
    </CardFrame>
  );
};
