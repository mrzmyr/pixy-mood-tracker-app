import type { ReactNode } from "react";
import type { LayoutChangeEvent } from "react-native";
import type { SummaryCard as SummaryCardData } from "../types";
import type { Context } from "./card-content";
import { RecapCardShell } from "./recap-card-shell";
import { getStatContent } from "./stat-content";

/** Card that describes the period. No claims about causes. */
export const SummaryCard = ({
  card,
  footer,
  onLayout,
  ...context
}: Context & {
  card: SummaryCardData;
  footer: ReactNode;
  onLayout?: (event: LayoutChangeEvent) => void;
}) => {
  const content = getStatContent(card, context);
  return (
    <RecapCardShell
      type={card.type}
      onLayout={onLayout}
      media={content.media}
      title={content.title}
      titleLabel={content.titleLabel}
      text={content.text}
      body={content.body}
      footer={footer}
    />
  );
};
