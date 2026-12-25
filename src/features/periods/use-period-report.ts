import { useLogState } from "@/features/logs";
import { useSettings } from "@/state/settings";
import { getPeriodReport } from "./report";

const toMissedAction = (start: string) => `period_not_missed_${start}`;

/** Period report of all entries, and the "No" to a forgotten period. */
export const usePeriodReport = () => {
  const { items } = useLogState();
  const { settings, addActionDone, hasActionDone } = useSettings();

  return {
    report: getPeriodReport({
      items,
      periodDays: settings.periodDays,
      birthControl: settings.birthControl,
      isMissedDismissed: (start) => hasActionDone(toMissedAction(start)),
    }),
    dismissMissed: (start: string) => addActionDone(toMissedAction(start)),
  };
};
