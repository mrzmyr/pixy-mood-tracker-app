import dayjs from "dayjs";
import noop from "lodash/noop";
import {
  Redirect,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { ScrollView, View } from "react-native";
import type { LayoutChangeEvent } from "react-native";
import { Secondary } from "@/components/type";
import { useFeedback } from "@/features/feedback";
import { useLogState } from "@/features/logs";
import { usePeopleState } from "@/features/people";
import { PeriodCard } from "@/features/periods";
import { useStoreReviewPrompt } from "@/features/review";
import { useTagsState } from "@/features/tags";
import useColors from "@/hooks/use-colors";
import { useScrollBottomPadding } from "@/hooks/use-scroll-bottom-padding";
import { t } from "@/lib/translation";
import { useAnalytics } from "@/state/analytics";
import { useFeatureFlag } from "@/state/feature-flags";
import { getCardProperties } from "../analytics";
import { buildCards } from "../build-cards";
import { FeedbackFooter } from "../components/feedback-footer";
import type { CardFeedback } from "../components/feedback-footer";
import { FeedbackSheet } from "../components/feedback-sheet";
import { PeriodStepper } from "../components/period-stepper";
import type { FeedbackReason } from "../feedback-reasons";
import { PatternCard } from "../components/pattern-card";
import { SummaryCard } from "../components/summary-card";
import { getCardId, isSummaryCard } from "../card-types";
import { getPeriod, shiftPeriod } from "../period";
import type { Period, RecapCard } from "../types";
import { useRecapInput } from "../use-recap-input";
import { isMostlyVisible } from "../visibility";
import type { Span } from "../visibility";

const isDateKey = (value: unknown): value is string =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/u.test(value) &&
  dayjs(value).isValid();

/** Empty period. Text color: secondary gray is under 4.5:1 on the screen. */
const EmptyRecaps = () => {
  const colors = useColors();
  return (
    <Secondary
      testID="recaps-empty"
      style={{ textAlign: "center", color: colors.text }}
    >
      {t("recaps_empty")}
    </Secondary>
  );
};

const cardKey = (card: RecapCard, period: Period) =>
  `${period.kind}:${period.start}:${getCardId(card)}`;

/**
 * Recap cards of one year. The date lives in route params; every kind
 * segment of the route opens the year. Each card counts as shown once per
 * screen visit, when half of it is on screen.
 */
const Recaps = () => {
  const colors = useColors();
  const paddingBottom = useScrollBottomPadding(16);
  const router = useRouter();
  const analytics = useAnalytics();
  const params = useLocalSearchParams<{ date?: string }>();
  const today = dayjs().format("YYYY-MM-DD");
  const period = getPeriod(
    "year",
    isDateKey(params.date) ? params.date : today
  );
  const isCurrent = period.end >= today;

  const input = useRecapInput(period);
  const { history } = input;
  const { tags, categories } = useTagsState();
  const { people } = usePeopleState();
  const cards = buildCards(input);
  const feedbackChannel = useFeedback();
  const logState = useLogState();
  const requestStoreReviewPrompt = useStoreReviewPrompt();
  const [feedback, setFeedback] = useState<ReadonlyMap<string, CardFeedback>>(
    new Map()
  );
  const [askingCard, setAskingCard] = useState<RecapCard | null>(null);

  const sendFeedback = (
    card: RecapCard,
    helpful: boolean,
    reasons: FeedbackReason[],
    note: string
  ) => {
    analytics.track("recaps:card_feedback_sent", {
      ...getCardProperties(card),
      helpful,
      reasons,
      has_note: note.length > 0,
    });
    if (note.length > 0) {
      // Notes go to the Pixy team like other feedback, never to analytics.
      void feedbackChannel.send({
        type: "other",
        source: "recaps",
        message: `${note}\n\nRecap card: ${card.type}`,
        // Without `onCancel`, a failed send shows the feedback error alert.
        onOk: noop,
      });
    }
    const key = cardKey(card, period);
    setFeedback(
      (current) =>
        new Map([...current, [key, helpful ? "helpful" : "not_helpful"]])
    );
    if (helpful) {
      requestStoreReviewPrompt({
        kind: "recap_helpful",
        entriesCount: logState.items.length,
        hasNotHelpful: [...feedback.values()].includes("not_helpful"),
      });
    }
  };

  const footerFor = (card: RecapCard, key: string) => (
    <FeedbackFooter
      feedback={feedback.get(key) ?? null}
      onHelpful={() => sendFeedback(card, true, [], "")}
      onNotHelpful={() => setAskingCard(card)}
      testID={`recap-feedback-${getCardId(card)}`}
    />
  );

  const viewport = useRef<Span>({ y: 0, height: 0 });
  const listY = useRef(0);
  const cardSpans = useRef(new Map<string, Span>());
  const shown = useRef(new Set<string>());

  const trackShown = () => {
    for (const card of cards) {
      const key = cardKey(card, period);
      const span = cardSpans.current.get(key);
      if (
        span &&
        !shown.current.has(key) &&
        isMostlyVisible(
          { y: listY.current + span.y, height: span.height },
          viewport.current
        )
      ) {
        shown.current.add(key);
        analytics.track("recaps:card_shown", getCardProperties(card));
      }
    }
  };

  // A new visit counts every card again, also after Back from a pushed page.
  const [visit, setVisit] = useState(0);
  useFocusEffect(
    useCallback(() => {
      shown.current = new Set();
      setVisit((current) => current + 1);
    }, [])
  );
  const onVisit = useEffectEvent((visitCount: number) => {
    if (visitCount > 0) {
      trackShown();
    }
  });
  useEffect(() => {
    onVisit(visit);
  }, [visit]);

  const onCardLayout = (key: string) => (event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    cardSpans.current.set(key, { y, height });
    trackShown();
  };

  const renderCard = (card: RecapCard) => {
    const key = cardKey(card, period);
    if (isSummaryCard(card)) {
      return (
        <SummaryCard
          key={key}
          card={card}
          history={history}
          people={people}
          tags={tags}
          period={period}
          today={today}
          onLayout={onCardLayout(key)}
          footer={footerFor(card, key)}
        />
      );
    }
    return (
      <PatternCard
        key={key}
        card={card}
        people={people}
        tags={tags}
        categories={categories}
        onLayout={onCardLayout(key)}
        footer={footerFor(card, key)}
      />
    );
  };

  const setPeriod = (next: Period) => router.setParams({ date: next.start });

  const page = (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: 16, paddingBottom, gap: 16 }}
      scrollEventThrottle={100}
      onLayout={(event) => {
        viewport.current = {
          y: viewport.current.y,
          height: event.nativeEvent.layout.height,
        };
        trackShown();
      }}
      onScroll={(event) => {
        viewport.current = {
          y: event.nativeEvent.contentOffset.y,
          height: viewport.current.height,
        };
        trackShown();
      }}
    >
      <View
        style={{ gap: 24 }}
        onLayout={(event) => {
          listY.current = event.nativeEvent.layout.y;
          trackShown();
        }}
      >
        {isCurrent && <PeriodCard />}
        {cards.length === 0 && <EmptyRecaps />}
        {cards.map(renderCard)}
      </View>
      <FeedbackSheet
        visible={askingCard !== null}
        onCancel={() => setAskingCard(null)}
        onSend={(reasons, note) => {
          if (askingCard) {
            sendFeedback(askingCard, false, reasons, note);
          }
          setAskingCard(null);
        }}
      />
    </ScrollView>
  );

  return (
    <>
      {page}
      <PeriodStepper
        label={dayjs(period.start).format("YYYY")}
        isCurrent={isCurrent}
        onPrevious={() => setPeriod(shiftPeriod(period, -1))}
        onNext={() => setPeriod(shiftPeriod(period, 1))}
      />
    </>
  );
};

/** Recaps behind flag `recaps`. Deep links with the flag off go to Settings. */
export const RecapsScreen = () =>
  useFeatureFlag("recaps") ? <Recaps /> : <Redirect href="/settings" />;
