import dayjs from "dayjs";
import { Redirect, Stack, useFocusEffect, useRouter } from "expo-router";
import CalendarDays from "lucide-react-native/icons/calendar-days";
import { useCallback } from "react";
import { Platform, ScrollView, View } from "react-native";
import { ButtonIcon } from "@/components/button-content";
import LinkButton from "@/components/link-button";
import { Copy, Heading, Label } from "@/components/typography";
import { RATING_KEYS } from "@/constants/ratings";
import { SPACE } from "@/constants/space";
import useColors from "@/hooks/use-colors";
import { useScrollBottomPadding } from "@/hooks/use-scroll-bottom-padding";
import { t } from "@/lib/translation";
import { useFeatureFlag } from "@/state/feature-flags";
import { useSetting } from "@/state/settings";
import { MoodDays, PeriodBar, SymptomDays } from "../components/day-strip";
import { MissedPeriod } from "../components/missed-period";
import { AddPeriodCard } from "../components/period-card";
import { Surface } from "../components/surface";
import type { Period, PeriodReport } from "../report";
import {
  getReportDetail,
  getReportTitle,
  getSymptomLabel,
} from "../report-text";
import { usePeriodReport } from "../use-period-report";

const LABEL_WIDTH = 96;

const HeaderEditButton = () => {
  const router = useRouter();
  return (
    <LinkButton
      accessibilityLabel={t("periods_edit")}
      onPress={() => router.push("/periods/edit")}
      hitSlop={12}
      testID="periods-edit"
    >
      <ButtonIcon icon={CalendarDays} size={24} />
    </LinkButton>
  );
};

const EditButton = () => {
  const router = useRouter();
  if (Platform.OS !== "ios") {
    return <Stack.Screen options={{ headerRight: HeaderEditButton }} />;
  }
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Button
        icon="calendar"
        accessibilityLabel={t("periods_edit")}
        onPress={() => router.push("/periods/edit")}
      >
        {t("periods_edit")}
      </Stack.Toolbar.Button>
    </Stack.Toolbar>
  );
};

/** Mood and symptoms on the same days, one row each. */
const Rows = ({ report }: { report: PeriodReport }) => {
  const rows = [
    {
      key: "mood",
      label: t("mood"),
      days: <MoodDays moods={report.moods} height={36} />,
    },
    ...report.symptoms.map(({ symptom, shares }) => ({
      key: symptom,
      label: getSymptomLabel(symptom),
      days: <SymptomDays shares={shares} />,
    })),
    {
      key: "period",
      label: null,
      days: <PeriodBar length={report.length} withIcon />,
    },
  ];
  return (
    <Surface style={{ gap: SPACE.md }}>
      {rows.map(({ key, label, days }) => (
        <View
          key={key}
          style={{ flexDirection: "row", alignItems: "center", gap: SPACE.md }}
        >
          <View style={{ width: LABEL_WIDTH }}>
            {label && <Copy size={14}>{label}</Copy>}
          </View>
          <View aria-hidden style={{ flex: 1 }}>
            {days}
          </View>
        </View>
      ))}
    </Surface>
  );
};

const getMoodName = (mood: number) =>
  t(RATING_KEYS[RATING_KEYS.length - 1 - Math.round(mood)]);

const PeriodRow = ({ period }: { period: Period }) => {
  const colors = useColors();
  const start = dayjs(period.start);
  const month = start.format(
    start.isSame(dayjs(), "year") ? "MMMM" : "MMMM YYYY"
  );
  const cycle =
    period.cycleLength === null
      ? null
      : t("periods_cycle_days", { count: period.cycleLength });
  const moods =
    period.before === null || period.after === null
      ? null
      : t("periods_a11y_moods", {
          before: getMoodName(period.before),
          after: getMoodName(period.after),
        });
  return (
    <View
      accessible
      accessibilityLabel={[month, cycle, moods].filter(Boolean).join(". ")}
      style={{ gap: SPACE.xs }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Label size={16} strong>
          {month}
        </Label>
        {cycle && (
          <Label size={14} style={{ color: colors.textSecondary }}>
            {cycle}
          </Label>
        )}
      </View>
      <View style={{ gap: SPACE.xs, marginTop: SPACE.xs }}>
        <MoodDays moods={period.moods} height={36} />
        <PeriodBar length={period.length} />
      </View>
    </View>
  );
};

const Report = ({
  report,
  onDismissMissed,
}: {
  report: PeriodReport;
  onDismissMissed: (start: string) => void;
}) => {
  const colors = useColors();
  const birthControl = useSetting("birthControl");
  const detail = getReportDetail(report);
  return (
    <>
      <View style={{ gap: SPACE.xs, paddingVertical: SPACE.sm }}>
        <Heading size={24}>{getReportTitle(report, birthControl)}</Heading>
        {detail && (
          <Copy size={16} style={{ color: colors.textSecondary }}>
            {detail}
          </Copy>
        )}
      </View>
      <Rows report={report} />
      {report.missed && (
        <MissedPeriod missed={report.missed} onDismiss={onDismissMissed} />
      )}
      <Surface style={{ gap: SPACE.xl }}>
        {report.periods.map((period) => (
          <PeriodRow key={period.start} period={period} />
        ))}
      </Surface>
    </>
  );
};

const Periods = () => {
  const colors = useColors();
  const paddingBottom = useScrollBottomPadding(SPACE.xxxl);
  const { report, dismissMissed } = usePeriodReport();

  const router = useRouter();
  const isHidden = report.kind === "hidden";

  // "I Don't Get a Period" in the calendar above: nothing left to show here.
  useFocusEffect(
    useCallback(() => {
      if (isHidden && router.canGoBack()) {
        router.back();
      }
    }, [isHidden, router])
  );

  if (isHidden) {
    return null;
  }
  const hasPattern = report.kind !== "empty" && report.kind !== "one";
  return (
    <>
      <EditButton />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={{
          padding: SPACE.lg,
          paddingBottom,
          gap: SPACE.lg,
        }}
      >
        {hasPattern ? (
          <Report report={report} onDismissMissed={dismissMissed} />
        ) : (
          <AddPeriodCard report={report} />
        )}
      </ScrollView>
    </>
  );
};

/** Details of the period report. Deep links with the flag off go to the calendar. */
export const PeriodsScreen = () =>
  useFeatureFlag("period-report") ? <Periods /> : <Redirect href="/calendar" />;
