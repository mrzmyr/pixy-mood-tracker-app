import { useRouter } from "expo-router";
import { Platform, View } from "react-native";
import Animated, { useAnimatedRef } from "react-native-reanimated";
import Sortable from "react-native-sortables";
import type {
  SortableGridDragEndParams,
  SortableGridRenderItemInfo,
} from "react-native-sortables";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import LinkButton from "@/components/link-button";
import MenuListHeadline from "@/components/menu-list-headline";
import useColors from "@/hooks/use-colors";
import { t } from "@/lib/translation";
import { useAnalytics } from "@/state/analytics";
import {
  GENERAL_CATEGORY_ID,
  groupTagsByCategory,
  hasTagCategories,
  moveTag,
  searchTagSections,
  toTagArrangement,
  toTagCategoryRows,
} from "../tag-categories";
import type { TagArrangement, TagCategoryRow } from "../tag-categories";
import { useTagsState, useTagsUpdater } from "../tags-provider";
import type { Tag } from "../tags-provider";
import { cardCorners } from "@/components/sortable/card-corners";
import { ReorderHandle } from "@/components/sortable/reorder-handle";
import { TagRow } from "./tag-row";
import { Copy } from "@/components/typography";
import { SPACE } from "@/constants/space";

const IS_IOS = Platform.OS === "ios";

/** Rows of one native list section above the tags. iOS only. */
export interface TagListSection {
  key: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const isCategoryChanged = (tags: Tag[], arrangement: TagArrangement[]) => {
  const categoryById = new Map(tags.map((tag) => [tag.id, tag.categoryId]));
  return arrangement.some(({ categoryId, tagIds }) =>
    tagIds.some((id) => categoryById.get(id) !== categoryId)
  );
};

/**
 * Active tags grouped by category, in one scrolling list. Drag a tag by its
 * handle to reorder it or move it into another category: a tag belongs to
 * the nearest category header above it. Headers open the category editor.
 * Archived tags are hidden and keep their category.
 *
 * A non-blank `query` shows only matching tags (see `searchTagSections`),
 * without `header` and without reordering: a drag across a filtered list
 * cannot tell where hidden tags go.
 */
export const TagCategoryList = ({
  header,
  query = "",
  hasBottomBar = true,
}: {
  /** Rendered above the first category, inside the scroll view. */
  header?: React.ReactElement;
  /**
   * iOS: native sections in place of `header`
   * ([tag-category-list.ios.tsx](./tag-category-list.ios.tsx)). Ignored here.
   */
  sections?: TagListSection[];
  /** Search text from the header search bar. */
  query?: string;
  /** Leave room for a bottom bar, for example `CreateTagAction`. */
  hasBottomBar?: boolean;
}) => {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const analytics = useAnalytics();
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const { tags, categories } = useTagsState();
  const { arrangeTags } = useTagsUpdater();

  const activeTags = tags.filter((tag) => !tag.isArchived);
  const sections = groupTagsByCategory(activeTags, categories);
  const allRows = toTagCategoryRows(sections);
  const isSearching = query.trim() !== "";
  const showsCategories = hasTagCategories(categories);
  // General alone: no header row. A drag still needs it to read the result.
  const hiddenHeaders = showsCategories
    ? []
    : allRows.filter((row) => row.type === "category");
  const rows = showsCategories
    ? allRows
    : allRows.filter((row) => row.type !== "category");

  const arrange = (
    arrangement: TagArrangement[],
    method: "drag" | "accessibility_action"
  ) => {
    analytics.track("tags:tags_arranged", {
      tags_count: activeTags.length,
      categories_count: categories.length,
      category_changed: isCategoryChanged(activeTags, arrangement),
      method,
    });
    arrangeTags(arrangement);
  };

  const onDragEnd = ({
    data,
    fromIndex,
    toIndex,
  }: SortableGridDragEndParams<TagCategoryRow>) => {
    if (fromIndex !== toIndex) {
      arrange(toTagArrangement([...hiddenHeaders, ...data]), "drag");
    }
  };

  const onMove = (tagId: Tag["id"], offset: -1 | 1) => {
    const arrangement = moveTag(toTagArrangement(allRows), tagId, offset);
    if (arrangement) {
      arrange(arrangement, "accessibility_action");
    }
  };

  const renderRow = (item: TagCategoryRow) => {
    if (item.type === "category") {
      const headline = (
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-end",
            marginTop: item.index === 0 ? 24 : 32,
            marginBottom: 4,
          }}
        >
          <MenuListHeadline
            style={{ flex: 1, width: "auto", marginTop: 0, marginBottom: 4 }}
          >
            {item.category.title}
          </MenuListHeadline>
          {/* General can be neither renamed nor deleted. */}
          {item.category.id !== GENERAL_CATEGORY_ID && (
            <LinkButton
              testID={`tag-category-edit-${item.category.id}`}
              accessibilityLabel={t("tag_category_edit_named", {
                title: item.category.title,
              })}
              onPress={() =>
                router.push({
                  pathname: "/tags/categories/[id]",
                  params: { id: item.category.id },
                })
              }
              style={{
                marginRight: IS_IOS ? 0 : 8,
              }}
            >
              {t("edit")}
            </LinkButton>
          )}
        </View>
      );
      // Nothing may land above the first header, so it keeps its slot.
      return item.index === 0 && !isSearching ? (
        <Sortable.Handle mode="fixed-order">{headline}</Sortable.Handle>
      ) : (
        headline
      );
    }

    if (item.type === "empty") {
      return (
        <View
          testID={`tag-category-empty-${item.category.id}`}
          style={{
            minHeight: 50,
            justifyContent: "center",
            paddingHorizontal: 16,
            backgroundColor: colors.menuListItemBackground,
            ...cardCorners(true, true),
          }}
        >
          <Copy size={14} style={{ color: colors.textSecondary }}>
            {showsCategories ? t("tag_category_empty") : t("tags_empty")}
          </Copy>
        </View>
      );
    }

    return (
      // Own background so a dragged row stays opaque above the others.
      <View
        style={{
          backgroundColor: colors.menuListItemBackground,
          overflow: "hidden",
          ...cardCorners(item.isFirst, item.isLast),
        }}
      >
        {/* Rows draw a top divider; the shift hides it on the first row. */}
        <View style={{ marginTop: item.isFirst && IS_IOS ? -1 : 0 }}>
          <TagRow
            tag={item.tag}
            onPress={() =>
              router.push({
                pathname: "/tags/[id]",
                params: { id: item.tag.id },
              })
            }
            dragHandle={
              isSearching ? undefined : (
                <ReorderHandle
                  testID={`tag-drag-handle-${item.tag.id}`}
                  label={t("tags_reorder_handle", { title: item.tag.title })}
                  onMove={(offset) => onMove(item.tag.id, offset)}
                />
              )
            }
          />
        </View>
      </View>
    );
  };

  const renderItem = ({ item }: SortableGridRenderItemInfo<TagCategoryRow>) =>
    renderRow(item);

  const searchRows = isSearching
    ? toTagCategoryRows(searchTagSections(sections, query)).filter(
        (row) => showsCategories || row.type !== "category"
      )
    : [];

  return (
    <Animated.ScrollView
      ref={scrollRef}
      testID="tag-category-list"
      // Search keeps the keyboard up; one tap still opens a result.
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      // iOS starts the content below the header and its search bar. It also
      // adds the home indicator inset, so only Android adds `insets.bottom`.
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{
        paddingBottom: (hasBottomBar ? 120 : 32) + (IS_IOS ? 0 : insets.bottom),
      }}
    >
      {!isSearching && header}
      {/* Android lists run full width (Material); iOS groups are inset. */}
      <View
        style={{
          paddingHorizontal: IS_IOS ? 16 : 0,
          paddingTop: showsCategories ? 0 : SPACE.xxl,
        }}
      >
        {isSearching ? (
          <View testID="tag-search-results">
            {searchRows.map((row) => (
              <View key={row.key}>{renderRow(row)}</View>
            ))}
            {searchRows.length === 0 && (
              <Copy
                size={14}
                testID="tag-search-empty"
                style={{
                  padding: 32,
                  textAlign: "center",
                  color: colors.textSecondary,
                }}
              >
                {t("tags_search_empty")}
              </Copy>
            )}
          </View>
        ) : (
          <Sortable.Grid
            columns={1}
            data={rows}
            keyExtractor={(row) => row.key}
            renderItem={renderItem}
            onDragEnd={onDragEnd}
            customHandle
            // Handles only drag, so the drag starts on touch like iOS reorder controls.
            dragActivationDelay={0}
            hapticsEnabled
            overDrag="vertical"
            activeItemScale={1.03}
            scrollableRef={scrollRef}
          />
        )}
      </View>
    </Animated.ScrollView>
  );
};
