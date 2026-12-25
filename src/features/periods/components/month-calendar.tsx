import dayjs from "dayjs";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { Pressable, View } from "react-native";
import { PressableScale } from "@/components/pressable-scale";
import { Heading, Label } from "@/components/typography";
import { DATE_FORMAT } from "@/constants/config";
import { RADIUS } from "@/constants/radius";
import { SPACE } from "@/constants/space";
import useColors from "@/hooks/use-colors";
import useHaptics from "@/hooks/use-haptics";
import { useWeekLocale } from "@/hooks/use-week-locale";
import { t } from "@/lib/translation";

const DAY_HEIGHT = 48;
const TOUCH_SIZE = 48;
const WEEK = [0, 1, 2, 3, 4, 5, 6];
/** Every month takes six rows, so the content below never moves. */
const WEEKS = [0, 1, 2, 3, 4, 5];

const DayButton = ({
  date,
  isSelected,
  isDisabled,
  onPress,
}: {
  date: string;
  isSelected: boolean;
  isDisabled: boolean;
  onPress: () => void;
}) => {
  const colors = useColors();
  const day = dayjs(date);
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={day.format("LL")}
      accessibilityState={{ selected: isSelected, disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      testID={`periods-day-${date}`}
      style={{
        flex: 1,
        height: DAY_HEIGHT,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: RADIUS.md,
        borderCurve: "continuous",
        opacity: isDisabled ? 0.35 : 1,
        backgroundColor: isSelected
          ? colors.periodDaySelected
          : colors.menuListItemBackground,
      }}
    >
      <Label
        size={16}
        strong={isSelected}
        style={{ color: isSelected ? "#FFFFFF" : colors.text }}
      >
        {day.format("D")}
      </Label>
    </PressableScale>
  );
};

/** One month of day buttons with previous and next month. No future days. */
export const MonthCalendar = ({
  month,
  today,
  selected,
  onChangeMonth,
  onPressDay,
}: {
  /** `YYYY-MM`. */
  month: string;
  today: string;
  selected: ReadonlySet<string>;
  onChangeMonth: (month: string) => void;
  onPressDay: (date: string) => void;
}) => {
  const colors = useColors();
  const haptics = useHaptics();
  const first = dayjs(`${month}-01`).locale(useWeekLocale());
  const gridStart = first.startOf("week");
  const isCurrentMonth = first.isSame(dayjs(today), "month");
  const steps = [
    {
      key: "previous",
      Icon: ChevronLeft,
      target: first.subtract(1, "month"),
      label: t("a11y_previous_month", {
        month: first.subtract(1, "month").format("MMMM YYYY"),
      }),
      isDisabled: false,
    },
    {
      key: "next",
      Icon: ChevronRight,
      target: first.add(1, "month"),
      label: t("a11y_next_month", {
        month: first.add(1, "month").format("MMMM YYYY"),
      }),
      isDisabled: isCurrentMonth,
    },
  ];

  return (
    <View style={{ gap: SPACE.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Heading size={20} style={{ flex: 1 }} testID="periods-month">
          {first.format(
            first.isSame(dayjs(today), "year") ? "MMMM" : "MMMM YYYY"
          )}
        </Heading>
        {steps.map(({ key, Icon, target, label, isDisabled }) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled: isDisabled }}
            disabled={isDisabled}
            onPress={() => onChangeMonth(target.format("YYYY-MM"))}
            testID={`periods-month-${key}`}
            style={({ pressed }) => ({
              width: TOUCH_SIZE,
              height: TOUCH_SIZE,
              alignItems: "center",
              justifyContent: "center",
              opacity: isDisabled || pressed ? 0.35 : 1,
            })}
          >
            <Icon size={24} color={colors.text} />
          </Pressable>
        ))}
      </View>
      <View style={{ gap: SPACE.xs }}>
        <View aria-hidden style={{ flexDirection: "row", gap: SPACE.xs }}>
          {WEEK.map((index) => (
            <Label
              key={index}
              size={12}
              style={{
                flex: 1,
                textAlign: "center",
                color: colors.textSecondary,
              }}
            >
              {gridStart.add(index, "day").format("dd")}
            </Label>
          ))}
        </View>
        {WEEKS.map((week) => (
          <View key={week} style={{ flexDirection: "row", gap: SPACE.xs }}>
            {WEEK.map((index) => {
              const day = gridStart.add(week * 7 + index, "day");
              const date = day.format(DATE_FORMAT);
              if (!day.isSame(first, "month")) {
                return (
                  <View key={date} style={{ flex: 1, height: DAY_HEIGHT }} />
                );
              }
              return (
                <DayButton
                  key={date}
                  date={date}
                  isSelected={selected.has(date)}
                  isDisabled={date > today}
                  onPress={() => {
                    void haptics.selection();
                    onPressDay(date);
                  }}
                />
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
};
