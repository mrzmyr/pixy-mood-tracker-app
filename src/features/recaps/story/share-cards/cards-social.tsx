import { View } from "react-native";
import useColors from "@/hooks/use-colors";
import { t, tDynamic } from "@/lib/translation";
import { firstName } from "../orbit-layout";
import { BigNumber, CardMonth, useEyebrow } from "./cards-mood";
import type { Counted, ShareCardData } from "./data";
import { CardAvatar, CardBar, CardChip, CardFrame, CardText } from "./parts";
import { useCardEnv } from "./env";

interface Props<Id extends keyof ShareCardData> {
  data: ShareCardData[Id];
}

const emotionLabel = (key: string) => tDynamic(`log_emotion_${key}`);

/** Tags of `items` that still exist, with title and dot color. */
const useTags = (items: Counted[]) => {
  const { ctx } = useCardEnv();
  const tagColors = useColors().tags;
  return items.flatMap((item) => {
    const tag = ctx.tags.get(item.id);
    return tag
      ? [
          {
            ...item,
            title: tag.title,
            color: tagColors[tag.color]?.dot ?? tagColors.slate?.dot ?? "#888",
          },
        ]
      : [];
  });
};

/** Chip size from 0.8 to 1.4 by days, against the most used one. */
const cloudScale = (days: number, top: number) => 0.8 + (0.6 * days) / top;

const Cloud = ({
  items,
}: {
  items: { id: string; label: string; days: number; dot?: string }[];
}) => {
  const top = Math.max(...items.map((item) => item.days), 1);
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
        alignItems: "center",
      }}
    >
      {items.map((item) => (
        <CardChip
          key={item.id}
          label={item.label}
          dot={item.dot}
          scale={cloudScale(item.days, top)}
        />
      ))}
    </View>
  );
};

/** Top 3 tags, each with its days and a bar in the tag color. */
export const TopTagsCard = ({ data }: Props<"top-tags">) => {
  const tags = useTags(data.tags);
  const top = Math.max(...tags.map((tag) => tag.days), 1);
  return (
    <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_top_tags")}>
      <View style={{ gap: 20 }}>
        {tags.map((tag) => (
          <View key={tag.id} style={{ gap: 8 }}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <CardText kind="body" numberOfLines={1} style={{ flexShrink: 1 }}>
                {tag.title}
              </CardText>
              <CardText kind="body" tone="muted">
                {t("recaps_story_days", { count: tag.days })}
              </CardText>
            </View>
            <CardBar share={tag.days / top} color={tag.color} height={14} />
          </View>
        ))}
      </View>
    </CardFrame>
  );
};

/** Most used tag as one big chip. */
export const TopTagCard = ({ data }: Props<"top-tag">) => {
  const [tag] = useTags([data.tag]);
  return (
    <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_top_tag")}>
      {tag && (
        <View style={{ gap: 16, alignItems: "flex-start" }}>
          <CardChip label={tag.title} dot={tag.color} scale={1.8} />
          <CardText kind="display">
            {t("recaps_story_days", { count: tag.days })}
          </CardText>
        </View>
      )}
    </CardFrame>
  );
};

/** Up to 12 tags, bigger for more days. */
export const TagCloudCard = ({ data }: Props<"tag-cloud">) => {
  const tags = useTags(data.tags);
  return (
    <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_filled")}>
      <Cloud
        items={tags.map((tag) => ({
          id: tag.id,
          label: tag.title,
          days: tag.days,
          dot: tag.color,
        }))}
      />
    </CardFrame>
  );
};

/** Tags whose days felt lighter, from the story's tag slide. */
export const LiftedTagsCard = ({ data }: Props<"lifted-tags">) => {
  const tags = useTags(data.tags);
  return (
    <CardFrame
      eyebrow={useEyebrow()}
      title={t("recaps_story_share_heading_lifted")}
    >
      <View style={{ gap: 12, alignItems: "flex-start" }}>
        {tags.map((tag) => (
          <CardChip
            key={tag.id}
            label={tag.title}
            dot={tag.color}
            scale={1.4}
            trailing={t("recaps_story_days", { count: tag.days })}
          />
        ))}
      </View>
    </CardFrame>
  );
};

/** Days of the most used tag on the month, in the tag color. */
export const TagDaysCard = ({ data }: Props<"tag-days">) => {
  const [tag] = useTags([{ id: data.tagId, days: data.dates.length }]);
  const dates = new Set(data.dates);
  return (
    <CardFrame
      eyebrow={useEyebrow()}
      title={t("recaps_share_card_tag_days", { tag: tag?.title ?? "" })}
    >
      <CardMonth
        colorOf={(date) => (dates.has(date) ? tag?.color : undefined)}
      />
    </CardFrame>
  );
};

/** Number of tags used in the month. */
export const TagCountCard = ({ data }: Props<"tag-count">) => (
  <CardFrame eyebrow={useEyebrow()}>
    <BigNumber
      value={data.count}
      label={t("recaps_share_card_tag_count", { count: data.count })}
    />
  </CardFrame>
);

/** Top 3 emotions, ranked, with their days. */
export const TopEmotionsCard = ({ data }: Props<"top-emotions">) => (
  <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_felt_most")}>
    <View style={{ gap: 14 }}>
      {data.emotions.map((emotion, index) => (
        <View
          key={emotion.id}
          style={{ flexDirection: "row", alignItems: "baseline", gap: 14 }}
        >
          <CardText kind="display" tone="accent" style={{ width: 34 }}>
            {index + 1}
          </CardText>
          <View style={{ flexShrink: 1 }}>
            <CardText kind="title" numberOfLines={1}>
              {emotionLabel(emotion.id)}
            </CardText>
            <CardText kind="label" tone="muted">
              {t("recaps_story_days", { count: emotion.days })}
            </CardText>
          </View>
        </View>
      ))}
    </View>
  </CardFrame>
);

/** Most felt emotion, big. */
export const TopEmotionCard = ({ data }: Props<"top-emotion">) => (
  <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_most_felt")}>
    <CardText kind="display" tone="accent" numberOfLines={2}>
      {emotionLabel(data.emotion.id)}
    </CardText>
    <CardText kind="title" tone="muted">
      {t("recaps_story_days", { count: data.emotion.days })}
    </CardText>
  </CardFrame>
);

/** Up to 12 emotions, bigger for more days. */
export const EmotionCloudCard = ({ data }: Props<"emotion-cloud">) => (
  <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_all_felt")}>
    <Cloud
      items={data.emotions.map((emotion) => ({
        id: emotion.id,
        label: emotionLabel(emotion.id),
        days: emotion.days,
      }))}
    />
  </CardFrame>
);

/** Emotions of the good days, fading down the list. */
export const GoodDayEmotionsCard = ({ data }: Props<"good-day-emotions">) => (
  <CardFrame eyebrow={useEyebrow()} title={t("recaps_share_card_good_felt")}>
    <View style={{ gap: 4 }}>
      {data.emotions.map((emotion, index) => (
        <CardText
          key={emotion.id}
          kind="display"
          tone={index === 0 ? "accent" : "text"}
          numberOfLines={1}
          style={{ opacity: 1 - index * 0.14 }}
        >
          {emotionLabel(emotion.id)}
        </CardText>
      ))}
    </View>
  </CardFrame>
);

const usePersonName = (personId: string) =>
  firstName(useCardEnv().ctx.people.get(personId)?.name ?? "");

const PersonRow = ({ person }: { person: Counted }) => (
  <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
    <CardAvatar personId={person.id} size={44} />
    <View style={{ flexShrink: 1 }}>
      <CardText kind="body" numberOfLines={1} style={{ fontWeight: "600" }}>
        {usePersonName(person.id)}
      </CardText>
      <CardText kind="label" tone="muted">
        {t("recaps_story_people_days", { count: person.days })}
      </CardText>
    </View>
  </View>
);

/** Up to 5 people by connected days. Counts only, never how it felt. */
export const ConnectedWithCard = ({ data }: Props<"connected-with">) => (
  <CardFrame
    eyebrow={useEyebrow()}
    title={t("recaps_share_card_connected_with")}
  >
    <View style={{ gap: 10 }}>
      {data.people.map((person) => (
        <PersonRow key={person.id} person={person} />
      ))}
    </View>
  </CardFrame>
);

/** Person with the most connected days, big. */
export const MostConnectedCard = ({ data }: Props<"most-connected">) => (
  <CardFrame
    eyebrow={useEyebrow()}
    title={t("recaps_share_card_most_connected")}
    bodyStyle={{ alignItems: "center" }}
  >
    <View style={{ alignItems: "center", gap: 14 }}>
      <CardAvatar personId={data.person.id} size={132} />
      <CardText kind="display" numberOfLines={1}>
        {usePersonName(data.person.id)}
      </CardText>
      <CardText kind="body" tone="muted">
        {t("recaps_story_people_days", { count: data.person.days })}
      </CardText>
    </View>
  </CardFrame>
);

/** Number of people connected in the month. */
export const PeopleCountCard = ({ data }: Props<"people-count">) => (
  <CardFrame eyebrow={useEyebrow()}>
    <BigNumber
      value={data.count}
      label={t("recaps_share_card_people_count", { count: data.count })}
    />
  </CardFrame>
);

const NewPerson = ({ personId }: { personId: string }) => (
  <View style={{ width: 84, alignItems: "center", gap: 6 }}>
    <CardAvatar personId={personId} size={64} />
    <CardText kind="label" numberOfLines={1}>
      {usePersonName(personId)}
    </CardText>
  </View>
);

/** People connected for the first time ever. */
export const NewPeopleCard = ({ data }: Props<"new-people">) => (
  <CardFrame eyebrow={useEyebrow()} title={t("recaps_story_share_heading_new")}>
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: 12,
      }}
    >
      {data.personIds.map((personId) => (
        <NewPerson key={personId} personId={personId} />
      ))}
    </View>
  </CardFrame>
);

/** Connected days with the most connected person on the month. */
export const PersonDaysCard = ({ data }: Props<"person-days">) => {
  const { look } = useCardEnv();
  const dates = new Set(data.dates);
  return (
    <CardFrame
      eyebrow={useEyebrow()}
      title={t("recaps_share_card_person_days", {
        name: usePersonName(data.personId),
      })}
    >
      <CardMonth
        colorOf={(date) => (dates.has(date) ? look.accent : undefined)}
      />
    </CardFrame>
  );
};
