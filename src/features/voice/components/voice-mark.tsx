import { View } from "react-native";
import { RADIUS } from "@/constants/radius";
import type { RATING_MAPPING } from "@/constants/ratings";
import { EmotionIndicator, EMOTIONS } from "@/features/logger";
import { PersonAvatar, usePeopleState } from "@/features/people";
import { TagIcon, useTagsState } from "@/features/tags";
import useScale from "@/hooks/use-scale";
import { useSetting } from "@/state/settings";
import type { TranscriptWord } from "../transcript-words";

// Sizes before a 24 pt word. A photo needs more room than a line icon.
const AVATAR_SIZE = 20;
const ICON_SIZE = 18;
const PIXEL_SIZE = 16;

const MoodPixel = ({ rating }: { rating: string }) => {
  const scale = useScale(useSetting("scaleType"));
  // SAFETY: mood spans carry a rating key as their id (`findHighlights`).
  const color = scale.colors[rating as keyof typeof RATING_MAPPING];
  return (
    <View
      style={{
        width: PIXEL_SIZE,
        height: PIXEL_SIZE,
        borderRadius: RADIUS.xs,
        backgroundColor: color?.background,
      }}
    />
  );
};

/**
 * Icon of the item a spoken word selects: avatar for a person, tag icon in
 * the tag color, emotion icon, or a pixel in the mood color. Nothing when
 * the item is gone.
 */
export const VoiceMark = ({
  mark,
}: {
  mark: NonNullable<TranscriptWord["mark"]>;
}) => {
  const { people } = usePeopleState();
  const { tags } = useTagsState();
  switch (mark.kind) {
    case "person": {
      const person = people.find(({ id }) => id === mark.id);
      return person ? (
        <PersonAvatar person={person} size={AVATAR_SIZE} />
      ) : null;
    }
    case "tag": {
      const tag = tags.find(({ id }) => id === mark.id);
      return tag ? (
        <TagIcon icon={tag.icon} color={tag.color} size={ICON_SIZE} />
      ) : null;
    }
    case "emotion": {
      const emotion = EMOTIONS.find(({ key }) => key === mark.id);
      return emotion ? (
        <EmotionIndicator emotion={emotion} size={ICON_SIZE} />
      ) : null;
    }
    case "mood": {
      return <MoodPixel rating={mark.id} />;
    }
    default: {
      return null;
    }
  }
};
