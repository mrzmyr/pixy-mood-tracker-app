import { t } from "@/lib/translation";
import type { BirthControl } from "@/state/settings/periods";
import type { PeriodReport, Symptom } from "./report";

/** Name of a symptom as a row label. */
export const getSymptomLabel = (symptom: Symptom) =>
  symptom === "tired" ? t("periods_tired") : t("periods_poor_sleep");

/** Name of a symptom inside a sentence. */
const getSymptomWord = (symptom: Symptom) =>
  symptom === "tired" ? t("periods_tired_word") : t("periods_poor_sleep_word");

/**
 * The one sentence of the report. Bleeding on hormonal birth control is no
 * natural period, so those people read "bleeding".
 */
export const getReportTitle = (
  { kind }: PeriodReport,
  birthControl: BirthControl | null
) => {
  const isBleeding = birthControl === "bleeding";
  switch (kind) {
    case "one": {
      return t("periods_one");
    }
    case "few": {
      return t("periods_few");
    }
    case "low": {
      return isBleeding ? t("periods_low_bleeding") : t("periods_low");
    }
    case "low_always": {
      return isBleeding
        ? t("periods_low_always_bleeding")
        : t("periods_low_always");
    }
    case "high": {
      return isBleeding ? t("periods_high_bleeding") : t("periods_high");
    }
    case "same": {
      return isBleeding ? t("periods_same_bleeding") : t("periods_same");
    }
    default: {
      return t("periods_empty");
    }
  }
};

/** How often it happened and what came with it. `null` without a pattern. */
export const getReportDetail = ({
  hits,
  usableCount,
  symptoms,
}: PeriodReport) => {
  if (hits === 0) {
    return null;
  }
  const times = t("periods_hits", { hits, total: usableCount });
  const words = symptoms.flatMap(({ symptom, isBefore }) =>
    isBefore ? [getSymptomWord(symptom)] : []
  );
  if (words.length === 0) {
    return times;
  }
  const [first, second] = words;
  const list = second ? t("periods_and", { first, second }) : first;
  return `${times} ${t("periods_often_with", { symptoms: list })}`;
};
