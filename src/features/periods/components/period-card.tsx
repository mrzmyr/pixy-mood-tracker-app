import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import Button from "@/components/button";
import { PressableScale } from "@/components/pressable-scale";
import { Copy, Heading } from "@/components/typography";
import { RADIUS } from "@/constants/radius";
import { SPACE } from "@/constants/space";
import useColors from "@/hooks/use-colors";
import { t } from "@/lib/translation";
import { useFeatureFlag } from "@/state/feature-flags";
import { useSetting } from "@/state/settings";
import type { PeriodReport } from "../report";
import { getReportDetail, getReportTitle } from "../report-text";
import { usePeriodReport } from "../use-period-report";
import { MoodDays, PeriodBar } from "./day-strip";
import { MissedPeriod } from "./missed-period";
import { Surface } from "./surface";

const STRIP_HEIGHT = 48;

/** Preview of a drop before the period, shown until the first period. */
const EXAMPLE = {
  moods: [2, 2, 1, 2, 1, 1, 2, 3, 3, 4, 4, 5, 4, 5, 5, 4, 5],
  length: 5,
};

const Strip = ({ moods, length }: Pick<PeriodReport, "moods" | "length">) => (
  <View style={{ gap: SPACE.xs }}>
    <MoodDays moods={moods} height={STRIP_HEIGHT} />
    <PeriodBar length={length} withIcon />
  </View>
);

/** Card without a pattern to open yet: it asks for a period. */
export const AddPeriodCard = ({ report }: { report: PeriodReport }) => {
  const router = useRouter();
  const birthControl = useSetting("birthControl");
  const isExample = report.periods.length === 0;
  return (
    <Surface style={{ gap: SPACE.xl }}>
      <Heading size={20}>{getReportTitle(report, birthControl)}</Heading>
      <View
        aria-hidden
        style={{ opacity: isExample ? 0.45 : 1 }}
        testID="periods-strip"
      >
        <Strip {...(isExample ? EXAMPLE : report)} />
      </View>
      <Button
        type="contrast"
        style={{ alignSelf: "flex-start", padding: SPACE.md }}
        onPress={() => router.push("/periods/edit")}
        testID="periods-add"
      >
        {t("periods_add")}
      </Button>
    </Surface>
  );
};

/** The answer. The whole card opens the details. */
const ReportCard = ({ report }: { report: PeriodReport }) => {
  const colors = useColors();
  const router = useRouter();
  const birthControl = useSetting("birthControl");
  const title = getReportTitle(report, birthControl);
  const detail = getReportDetail(report);
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title} ${detail}` : title}
      onPress={() => router.push("/periods")}
      style={{ borderRadius: RADIUS.md }}
      testID="periods-card"
    >
      <Surface style={{ gap: SPACE.xl }}>
        <View style={{ gap: SPACE.xs }}>
          <Heading size={20}>{title}</Heading>
          {detail && (
            <Copy size={16} style={{ color: colors.textSecondary }}>
              {detail}
            </Copy>
          )}
        </View>
        <Strip moods={report.moods} length={report.length} />
      </Surface>
    </PressableScale>
  );
};

const PeriodCards = () => {
  const { report, dismissMissed } = usePeriodReport();
  let card: ReactNode = <ReportCard report={report} />;
  if (report.kind === "hidden") {
    return null;
  }
  if (report.kind === "empty" || report.kind === "one") {
    card = <AddPeriodCard report={report} />;
  }
  return (
    <View style={{ gap: SPACE.lg }}>
      {card}
      {report.missed && (
        <MissedPeriod missed={report.missed} onDismiss={dismissMissed} />
      )}
    </View>
  );
};

/**
 * Mood around the period, behind flag `period-report`. Renders nothing for
 * people who get no period.
 */
export const PeriodCard = () =>
  useFeatureFlag("period-report") ? <PeriodCards /> : null;
