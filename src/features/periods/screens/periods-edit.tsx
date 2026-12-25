import isEqual from "lodash/isEqual";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import LinkButton from "@/components/link-button";
import MenuList from "@/components/menu-list";
import MenuListItem from "@/components/menu-list-item";
import RouteModalHeader from "@/components/route-modal-header";
import { Copy, Heading } from "@/components/typography";
import { SPACE } from "@/constants/space";
import { useLogState } from "@/features/logs";
import useColors from "@/hooks/use-colors";
import { useDiscardGuard } from "@/hooks/use-discard-guard";
import { useToday } from "@/hooks/use-today";
import { t } from "@/lib/translation";
import { useAnalytics } from "@/state/analytics";
import { useFeatureFlag } from "@/state/feature-flags";
import { useSettings } from "@/state/settings";
import type { BirthControl } from "@/state/settings/periods";
import { MonthCalendar } from "../components/month-calendar";
import { getBleedingDays, toCorrections, toggleDay } from "../report";

const isMonth = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-(?:0[1-9]|1[0-2])$/u.test(value);

const BirthControlQuestion = ({
  onAnswer,
}: {
  onAnswer: (answer: BirthControl) => void;
}) => {
  const colors = useColors();
  return (
    <>
      <View style={{ gap: SPACE.sm }}>
        <Heading size={24}>{t("periods_birth_control_question")}</Heading>
        <Copy size={16} style={{ color: colors.textSecondary }}>
          {t("periods_birth_control_hint")}
        </Copy>
      </View>
      <MenuList>
        <MenuListItem
          title={t("periods_no")}
          onPress={() => onAnswer("no")}
          testID="periods-birth-control-no"
        />
        <MenuListItem
          title={t("periods_birth_control_bleeding")}
          onPress={() => onAnswer("bleeding")}
          testID="periods-birth-control-bleeding"
        />
        <MenuListItem
          title={t("periods_birth_control_no_bleeding")}
          onPress={() => onAnswer("no_bleeding")}
          testID="periods-birth-control-no-bleeding"
        />
      </MenuList>
      <LinkButton
        type="secondary"
        onPress={() => onAnswer("skipped")}
        testID="periods-birth-control-skip"
      >
        {t("periods_skip")}
      </LinkButton>
    </>
  );
};

/**
 * Period calendar. The first save asks once about hormonal birth control:
 * it changes bleeding, so the report has to know.
 */
const PeriodsEdit = () => {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const analytics = useAnalytics();
  const today = useToday();
  const params = useLocalSearchParams<{ month?: string }>();
  const { items } = useLogState();
  const { settings, setSettings } = useSettings();
  const stored = getBleedingDays(items, settings.periodDays);
  const [selected, setSelected] = useState<ReadonlySet<string>>(stored);
  const [month, setMonth] = useState(
    isMonth(params.month) ? params.month : today.slice(0, 7)
  );
  const [isAsking, setIsAsking] = useState(false);
  const isDirty = !isEqual(stored, selected);
  const { allowLeave } = useDiscardGuard({ isDirty });

  const close = () => {
    allowLeave();
    router.back();
  };

  const saveAnswer = (birthControl: BirthControl) => {
    setSettings((current) => ({
      ...current,
      birthControl,
      steps:
        birthControl === "no_bleeding"
          ? current.steps.filter((step) => step !== "menstruation")
          : current.steps,
    }));
    close();
  };

  const saveDays = () => {
    analytics.track("periods:days_saved");
    setSettings((current) => ({
      ...current,
      periodDays: toCorrections(items, selected),
    }));
    if (selected.size > 0 && settings.birthControl === null) {
      setIsAsking(true);
    } else {
      close();
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {isAsking ? (
        <RouteModalHeader
          title={t("periods_birth_control")}
          onClose={() => saveAnswer("skipped")}
          closeTestID="periods-birth-control-close"
        />
      ) : (
        <RouteModalHeader
          title={t("periods_edit_title")}
          onClose={() => router.back()}
          closeTestID="periods-edit-cancel"
          confirm={{
            label: t("save"),
            onPress: saveDays,
            disabled: !isDirty,
            testID: "periods-edit-save",
          }}
        />
      )}
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          padding: SPACE.lg,
          paddingBottom: insets.bottom + SPACE.lg,
          gap: SPACE.xxl,
        }}
      >
        {isAsking ? (
          <BirthControlQuestion onAnswer={saveAnswer} />
        ) : (
          <>
            <MonthCalendar
              month={month}
              today={today}
              selected={selected}
              onChangeMonth={setMonth}
              onPressDay={(date) =>
                setSelected((current) => toggleDay(current, date, today))
              }
            />
            <LinkButton
              type="secondary"
              onPress={() => saveAnswer("no_bleeding")}
              testID="periods-no-period"
            >
              {t("periods_no_period")}
            </LinkButton>
          </>
        )}
      </ScrollView>
    </View>
  );
};

/** Deep links with the flag off go to the calendar. */
export const PeriodsEditScreen = () =>
  useFeatureFlag("period-report") ? (
    <PeriodsEdit />
  ) : (
    <Redirect href="/calendar" />
  );
