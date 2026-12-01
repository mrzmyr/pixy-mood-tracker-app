import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { FloatButton } from "@/components/float-button";
import { FLOAT_BUTTON_SIZE } from "@/constants/float-button";
import { isConfirmed } from "@/lib/prompt-cancel";
import { askToRemove } from "@/lib/prompts";
import { t } from "@/lib/translation";
import { useAnalytics } from "@/state/analytics";
import useColors from "@/hooks/use-colors";
import { useLogState, useLogUpdater } from "@/features/logs";
import type { LogItem } from "@/features/logs";

import { getDayDateTitle } from "@/lib/utils";
import dayjs from "dayjs";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { FlatList, View } from "react-native";
import Plus from "lucide-react-native/icons/plus";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Entry } from "./entry";
import { Header } from "./header";
import { INSET } from "./layout";
import { getItemDate, getItemShownTime } from "@/lib/log-dates";
import { HAS_FLOATING_HEADER } from "@/constants/floating-header";

// Same spot as the calendar float button: 20 from the right and from the
// bottom safe area.
const FAB_MARGIN = 20;
// Space between the last card and the float button.
const FAB_CLEARANCE = 16;
// Space between two cards.
const CARD_GAP = 12;

const keyExtractor = (item: LogItem) => item.id;
const CardGap = () => <View style={{ height: CARD_GAP }} />;

/**
 * Day entry list modal, opened from a calendar day.
 *
 * `date` is a local `YYYY-MM-DD` day; entries are matched by `dateTime` and
 * shown oldest first as full-width cards in one vertical list. Chip and
 * photo rows inside a card scroll sideways; they have no parent that
 * scrolls the same way, so the swipe stays with the row.
 *
 * The optional `entry` param is an entry id: the list opens scrolled to it.
 * A new entry added from here is scrolled into view when the logger closes.
 * The list is a `FlatList`, not a `FlashList`: the modal sits under the
 * photo viewer and logger, and a frozen screen leaves `FlashList` headers
 * stale; `FlatList` keeps variable card heights without recycling. New
 * entries from here use the current time on that day.
 *
 * Long notes fold to a few lines behind "More". The ids of unfolded entries
 * live here, not in the cards: the list unmounts cards that scroll away.
 * The state ends with the list, so the next visit starts folded. Folding a
 * note scrolls its card to the top, because the list shrinks under the reader.
 *
 * Add is a float button at the bottom right, like on the calendar. The
 * list ends with padding, so the last card scrolls clear of it and of the
 * bottom safe area.
 *
 * The list closes once its last entry is gone: deleted here, deleted in the
 * edit sheet, or moved to another day. It waits for focus, so an edit sheet
 * on top closes first. A day that opens empty stays open.
 *
 * Title and close live in the native stack header. The list is the first
 * view of the screen, so iOS insets it below the header. On iOS 26 the
 * header is transparent and cards scroll under it: scrolling to an entry
 * keeps the card below the header.
 */
export const LogList = () => {
  const router = useRouter();
  const { date, entry } = useLocalSearchParams<{
    date: string;
    entry?: string;
  }>();
  const colors = useColors();
  const logState = useLogState();
  const analytics = useAnalytics();
  const insets = useSafeAreaInsets();
  const logUpdater = useLogUpdater();
  const headerHeight = useHeaderHeight();
  // Header covers the list only when it is transparent.
  const viewOffset = HAS_FLOATING_HEADER ? headerHeight : 0;

  const items = logState.items
    .filter((item) => getItemDate(item) === date)
    .sort((a, b) => getItemShownTime(a) - getItemShownTime(b));

  const close = () => {
    analytics.track("day:closed");
    router.back();
  };

  const add = () => {
    analytics.track("day:add_tapped");
    const now = dayjs();
    const time = dayjs(date).hour(now.hour()).minute(now.minute());
    router.push({
      pathname: "/logs/create/[dateTime]",
      params: {
        // The day of an entry from a time zone ahead can still be tomorrow
        // here. An entry never starts in the future.
        dateTime: (time.isAfter(now) ? now : time).toISOString(),
      },
    });
  };

  const edit = (item: LogItem) => {
    analytics.track("day:edit_tapped");
    router.push({ pathname: "/logs/[id]/edit", params: { id: item.id } });
  };

  const remove = (item: LogItem) => {
    analytics.track("day:delete_tapped");
    logUpdater.deleteLog(item.id);
    logUpdater.sweepPhotos();
  };

  const _delete = async (item: LogItem) => {
    if (await isConfirmed(askToRemove())) {
      remove(item);
    }
  };

  const [expandedNotes, setExpandedNotes] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  // Id of the entry whose note just folded. Folding a long note shrinks the
  // list under the scroll offset and throws the reader far down the day.
  const foldedNote = useRef<string | null>(null);
  const toggleNote = (item: LogItem) => {
    if (expandedNotes.has(item.id)) {
      foldedNote.current = item.id;
    }
    setExpandedNotes((current) => {
      const next = new Set(current);
      if (!next.delete(item.id)) {
        next.add(item.id);
      }
      return next;
    });
  };

  const isEmpty = items.length === 0;
  const hasShownEntries = useRef(false);
  useEffect(() => {
    if (!isEmpty) {
      hasShownEntries.current = true;
    }
  }, [isEmpty]);
  // An empty day view has nothing to show: close it.
  useFocusEffect(
    useCallback(() => {
      if (isEmpty && hasShownEntries.current) {
        router.back();
      }
    }, [isEmpty, router])
  );

  const listRef = useRef<FlatList<LogItem>>(null);
  const knownIds = useRef<Set<string> | null>(null);

  const scrollToEntry = useEffectEvent((id: string, animated: boolean) => {
    const index = items.findIndex((item) => item.id === id);
    if (index !== -1) {
      listRef.current?.scrollToIndex({
        index,
        animated,
        viewPosition: 0,
        viewOffset,
      });
    }
  });

  // Open at the requested entry. Later edits do not pull the list back.
  useEffect(() => {
    if (entry) {
      scrollToEntry(entry, false);
    }
  }, [entry]);

  // Show an entry added while the list is open.
  useEffect(() => {
    const known = knownIds.current;
    knownIds.current = new Set(items.map((item) => item.id));
    const added =
      known && known.size > 0 && items.find((item) => !known.has(item.id));
    if (added) {
      scrollToEntry(added.id, true);
    }
  }, [items]);

  return (
    <>
      <Header title={getDayDateTitle(date)} onClose={close} />
      <FlatList
        ref={listRef}
        testID="log-list"
        style={{ flex: 1 }}
        contentInsetAdjustmentBehavior="automatic"
        data={items}
        keyExtractor={keyExtractor}
        extraData={expandedNotes}
        // The list shrinks once a folded note is laid out: only then bring its
        // card back to the top.
        onContentSizeChange={() => {
          const id = foldedNote.current;
          foldedNote.current = null;
          const index = items.findIndex((item) => item.id === id);
          if (index !== -1) {
            listRef.current?.scrollToIndex({
              index,
              animated: false,
              viewPosition: 0,
              viewOffset,
            });
          }
        }}
        renderItem={({ item, index }) => (
          <Entry
            item={item}
            onEdit={edit}
            onDelete={_delete}
            position={{ index, count: items.length }}
            isNoteExpanded={expandedNotes.has(item.id)}
            onToggleNote={toggleNote}
          />
        )}
        ItemSeparatorComponent={CardGap}
        initialNumToRender={4}
        windowSize={5}
        // Cards have no fixed height: jump near the target, then retry once
        // the cards on the way are measured.
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          listRef.current?.scrollToOffset({
            offset: averageItemLength * index - viewOffset,
            animated: false,
          });
          setTimeout(
            () =>
              listRef.current?.scrollToIndex({
                index,
                animated: false,
                viewOffset,
              }),
            100
          );
        }}
        contentContainerStyle={{
          paddingHorizontal: INSET,
          paddingTop: 4,
          paddingBottom:
            insets.bottom + FAB_MARGIN + FLOAT_BUTTON_SIZE + FAB_CLEARANCE,
        }}
      />
      <View
        style={{
          position: "absolute",
          right: FAB_MARGIN,
          bottom: FAB_MARGIN + insets.bottom,
        }}
      >
        <FloatButton
          testID="log-list-add"
          accessibilityLabel={t("add_entry")}
          onPress={add}
        >
          <Plus
            color={colors.primaryButtonText}
            width={24}
            height={24}
            strokeWidth={2.5}
          />
        </FloatButton>
      </View>
    </>
  );
};
