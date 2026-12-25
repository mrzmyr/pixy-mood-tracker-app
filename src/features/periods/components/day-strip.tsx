import Droplet from "lucide-react-native/icons/droplet";
import { View } from "react-native";
import { RADIUS } from "@/constants/radius";
import { RATING_KEYS } from "@/constants/ratings";
import { SPACE } from "@/constants/space";
import useColors from "@/hooks/use-colors";
import useScale from "@/hooks/use-scale";
import { useSetting } from "@/state/settings";
import { FIRST_DAY_INDEX, STRIP_OFFSETS } from "../report";

const DAY_GAP = 3;
const BAR_HEIGHT = 5;

/** `color` is a 6-digit hex. */
const withOpacity = (color: string, opacity: number) =>
  `${color}${Math.round(opacity * 255)
    .toString(16)
    .padStart(2, "0")}`;

/** `null` draws a hollow pill. */
const Days = ({
  fills,
  height,
}: {
  fills: (string | null)[];
  height: number;
}) => {
  const colors = useColors();
  return (
    <View style={{ flexDirection: "row", gap: DAY_GAP }}>
      {fills.map((fill, index) => (
        <View
          key={STRIP_OFFSETS[index]}
          style={{
            flex: 1,
            height,
            borderRadius: RADIUS.full,
            backgroundColor: fill ?? undefined,
            borderWidth: fill === null ? 1 : 0,
            borderColor: colors.recapCardBorder,
          }}
        />
      ))}
    </View>
  );
};

/**
 * One pill per day around the first bleeding day, in the mood color of the
 * user's scale. Days without a mood are hollow: gray is the neutral mood.
 * Parent supplies the accessible label.
 */
export const MoodDays = ({
  moods,
  height,
}: {
  moods: (number | null)[];
  height: number;
}) => {
  const scale = useScale(useSetting("scaleType"));
  return (
    <Days
      height={height}
      fills={moods.map((mood) =>
        mood === null
          ? null
          : scale.colors[RATING_KEYS[RATING_KEYS.length - 1 - Math.round(mood)]]
              .background
      )}
    />
  );
};

/** Like {@link MoodDays}: the more often on a day, the stronger the pill. */
export const SymptomDays = ({ shares }: { shares: number[] }) => {
  const colors = useColors();
  return (
    <Days
      height={20}
      fills={shares.map((share) =>
        share < 0.15
          ? colors.textInputBackground
          : withOpacity(colors.periodSymptom, 0.2 + share * 0.8)
      )}
    />
  );
};

/** Rose bar below the bleeding days of a strip, with a droplet if `withIcon`. */
export const PeriodBar = ({
  length,
  withIcon = false,
}: {
  length: number;
  withIcon?: boolean;
}) => {
  const colors = useColors();
  const maxLength = STRIP_OFFSETS.length - FIRST_DAY_INDEX;
  const barLength = Math.min(maxLength, length);
  return (
    <View style={{ flexDirection: "row", gap: DAY_GAP }}>
      <View style={{ flex: FIRST_DAY_INDEX }} />
      <View style={{ flex: barLength, alignItems: "center", gap: SPACE.xs }}>
        <View
          style={{
            width: "100%",
            height: BAR_HEIGHT,
            borderRadius: RADIUS.full,
            backgroundColor: colors.menstruationFull,
          }}
        />
        {withIcon && (
          <Droplet
            size={18}
            color={colors.menstruationFull}
            fill={colors.menstruationFull}
          />
        )}
      </View>
      {barLength < maxLength && (
        <View style={{ flex: maxLength - barLength }} />
      )}
    </View>
  );
};
