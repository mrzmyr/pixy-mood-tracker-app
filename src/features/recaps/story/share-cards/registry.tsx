import type { SlideContext } from "../slides";
import * as more from "./cards-more";
import * as mood from "./cards-mood";
import * as photos from "./cards-photos";
import * as social from "./cards-social";
import type { ShareCardData, ShareCardId, ShareCardItem } from "./data";
import { CardEnvContext, getCardSize } from "./env";
import type { ShareCardStyle } from "./styles";

/** Renderer of every card id. The type keeps it complete. */
const CARDS = {
  pixels: mood.PixelsCard,
  "mood-mix": mood.MoodMixCard,
  "good-share": mood.GoodShareCard,
  "day-by-day": mood.DayByDayCard,
  "month-felt": mood.MonthFeltCard,
  "best-day": mood.BestDayCard,
  brightest: mood.BrightestCard,
  week: mood.WeekCard,
  "best-weekday": mood.BestWeekdayCard,
  weekend: mood.WeekendCard,
  halves: mood.HalvesCard,
  streak: mood.StreakCard,
  "days-checked": mood.DaysCheckedCard,
  "check-ins": mood.CheckInsCard,
  "day-slot": mood.DaySlotCard,
  numbers: mood.NumbersCard,
  "pixels-photos": photos.PixelsPhotosCard,
  "photo-hero": photos.PhotoHeroCard,
  "photo-trio": photos.PhotoTrioCard,
  "photo-grid": photos.PhotoGridCard,
  "photo-mosaic": photos.PhotoMosaicCard,
  "photo-film": photos.PhotoFilmCard,
  "photo-polaroid": photos.PhotoPolaroidCard,
  "best-day-photo": photos.BestDayPhotoCard,
  "photo-count": photos.PhotoCountCard,
  "photo-calendar": photos.PhotoCalendarCard,
  "photo-moods": photos.PhotoMoodsCard,
  "top-tags": social.TopTagsCard,
  "top-tag": social.TopTagCard,
  "tag-cloud": social.TagCloudCard,
  "lifted-tags": social.LiftedTagsCard,
  "tag-days": social.TagDaysCard,
  "tag-count": social.TagCountCard,
  "top-emotions": social.TopEmotionsCard,
  "top-emotion": social.TopEmotionCard,
  "emotion-cloud": social.EmotionCloudCard,
  "good-day-emotions": social.GoodDayEmotionsCard,
  "connected-with": social.ConnectedWithCard,
  "most-connected": social.MostConnectedCard,
  "people-count": social.PeopleCountCard,
  "new-people": social.NewPeopleCard,
  "person-days": social.PersonDaysCard,
  nights: more.NightsCard,
  "good-nights": more.GoodNightsCard,
  "sleep-pixels": more.SleepPixelsCard,
  "sleep-mood": more.SleepMoodCard,
  places: more.PlacesCard,
  trip: more.TripCard,
  "year-so-far": more.YearSoFarCard,
  "days-left": more.DaysLeftCard,
} satisfies {
  [Id in ShareCardId]: (props: { data: ShareCardData[Id] }) => React.ReactNode;
};

const CardBody = ({ item }: { item: ShareCardItem }) => {
  // SAFETY: `CARDS[item.id]` is the renderer of `item.id`, so it takes
  // `item.data`. TypeScript cannot narrow the pair from the union.
  const Card = CARDS[item.id] as (props: {
    data: ShareCardItem["data"];
  }) => React.ReactNode;
  return <Card data={item.data} />;
};

/** One share card in one style, `width` wide and 4:5 tall. */
export const ShareCardView = ({
  item,
  look,
  width,
  ctx,
}: {
  item: ShareCardItem;
  look: ShareCardStyle;
  width: number;
  ctx: SlideContext;
}) => (
  <CardEnvContext value={{ look, size: getCardSize(width), ctx }}>
    <CardBody item={item} />
  </CardEnvContext>
);
