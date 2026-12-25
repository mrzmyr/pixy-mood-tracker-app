import dayjs from "dayjs";
import { useRouter } from "expo-router";
import { View } from "react-native";
import Button from "@/components/button";
import { Copy } from "@/components/typography";
import { SPACE } from "@/constants/space";
import { t } from "@/lib/translation";
import type { PeriodReport } from "../report";
import { Surface } from "./surface";

/** Asks for a period the user may have forgotten to log. */
export const MissedPeriod = ({
  missed,
  onDismiss,
}: {
  missed: NonNullable<PeriodReport["missed"]>;
  onDismiss: (start: string) => void;
}) => {
  const router = useRouter();
  return (
    <Surface style={{ gap: SPACE.md }}>
      <Copy size={16} strong>
        {t("periods_missed", { month: dayjs(missed.month).format("MMMM") })}
      </Copy>
      <View style={{ flexDirection: "row", gap: SPACE.sm }}>
        <Button
          type="tertiary"
          style={{ flex: 1, padding: SPACE.md }}
          testID="periods-missed-add"
          onPress={() =>
            router.push({
              pathname: "/periods/edit",
              params: { month: missed.month },
            })
          }
        >
          {t("add")}
        </Button>
        <Button
          type="tertiary"
          style={{ flex: 1, padding: SPACE.md }}
          testID="periods-missed-no"
          onPress={() => onDismiss(missed.start)}
        >
          {t("periods_no")}
        </Button>
      </View>
    </Surface>
  );
};
