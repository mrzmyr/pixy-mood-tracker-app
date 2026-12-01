import { useRouter } from "expo-router";
import { View } from "react-native";
import {
  Background,
  Button,
  Circle,
  HStack,
  Rectangle,
  Host,
  List,
  RNHostView,
  Section,
  Spacer,
  SwipeActions,
  Text,
  UnevenRoundedRectangle,
  VStack,
} from "@expo/ui/swift-ui";
import {
  accessibilityAddTraits,
  accessibilityElement,
  accessibilityLabel,
  buttonStyle,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  listRowBackground,
  listRowInsets,
  listRowSeparator,
  listRowSpacing,
  listSectionSpacing,
  listStyle,
  moveDisabled,
  onTapGesture,
  padding,
  scrollContentBackground,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { SettingsRow } from "@/components/settings-form";
import { HAS_FLOATING_HEADER } from "@/constants/floating-header";
import useColors from "@/hooks/use-colors";
import { t } from "@/lib/translation";
import { useAnalytics } from "@/state/analytics";
import { useFeatureFlag } from "@/state/feature-flags";
import {
  GENERAL_CATEGORY_ID,
  groupTagsByCategory,
  hasTagCategories,
  moveRows,
  searchTagSections,
  toTagArrangement,
  toTagCategoryRows,
} from "../tag-categories";
import type { TagArrangement, TagCategoryRow } from "../tag-categories";
import { useTagsState, useTagsUpdater } from "../tags-provider";
import type { Tag } from "../tags-provider";
import { useTagActions } from "../use-tag-actions";
import { TagIcon } from "./tag-icon";
import type { TagListSection } from "./tag-category-list";

/** Rows draw their own card, so the list draws no background or divider. */
const ROW_MODIFIERS = [
  listRowBackground("clear"),
  listRowInsets({ top: 0, bottom: 0, leading: 0, trailing: 0 }),
  listRowSeparator("hidden"),
];

const DOT_SIZE = 10;

/**
 * Corner of a native inset grouped section, so card rows match the sections
 * above them. iOS 26: 26 pt, measured on the simulator. Older iOS: 10 pt,
 * not measured.
 */
const SECTION_RADIUS = HAS_FLOATING_HEADER ? 26 : 10;

/** Archive on a swipe right, delete on a swipe left. */
const TagSwipeActions = ({ tag }: { tag: Tag }) => {
  const colors = useColors();
  const { confirmDelete, archive } = useTagActions();
  return (
    <>
      <SwipeActions.Actions edge="leading" allowsFullSwipe={false}>
        <Button
          testID={`tag-archive-${tag.id}`}
          label={t("archive_tag")}
          systemImage="archivebox"
          onPress={() => archive(tag)}
          modifiers={[tint(colors.tint)]}
        />
      </SwipeActions.Actions>
      <SwipeActions.Actions edge="trailing" allowsFullSwipe={false}>
        <Button
          testID={`tag-delete-${tag.id}`}
          label={t("delete")}
          systemImage="trash"
          onPress={() => confirmDelete(tag)}
          modifiers={[tint(colors.danger)]}
        />
      </SwipeActions.Actions>
    </>
  );
};

/** Tag icon (flag `tag-icons`) or color dot, 20 pt wide. */
const TagMark = ({ tag }: { tag: Tag }) => {
  const colors = useColors();
  const hasTagIcons = useFeatureFlag("tag-icons");
  return hasTagIcons ? (
    <View collapsable={false}>
      <TagIcon icon={tag.icon} color={tag.color} size={20} />
    </View>
  ) : (
    <View
      style={{
        width: DOT_SIZE,
        height: DOT_SIZE,
        borderRadius: DOT_SIZE / 2,
        marginHorizontal: 5,
        backgroundColor: colors.tags[tag.color]?.dot ?? colors.text,
      }}
    />
  );
};

/** General alone: a plain native row; the list draws card and separator. */
const NativeRow = ({
  row,
  isSearching,
}: {
  row: TagCategoryRow;
  isSearching: boolean;
}) => {
  const router = useRouter();
  if (row.type === "category") {
    return null;
  }
  if (row.type === "empty") {
    return (
      <Text
        key={row.key}
        testID={`tag-category-empty-${row.category.id}`}
        modifiers={[
          moveDisabled(),
          foregroundStyle({ type: "color", color: "secondaryLabel" }),
        ]}
      >
        {t("tags_empty")}
      </Text>
    );
  }
  const { tag } = row;
  return (
    <SwipeActions key={row.key} modifiers={[moveDisabled(isSearching)]}>
      <SettingsRow
        testID={`tag-row-${tag.id}`}
        title={tag.title}
        icon={<TagMark tag={tag} />}
        onPress={() =>
          router.push({ pathname: "/tags/[id]", params: { id: tag.id } })
        }
      />
      <TagSwipeActions tag={tag} />
    </SwipeActions>
  );
};

/**
 * More categories: a header, drop target, or tag row that draws its own
 * piece of a rounded card, so a tag can be dragged across headers.
 */
const CardRow = ({
  row,
  isSearching,
}: {
  row: TagCategoryRow;
  isSearching: boolean;
}) => {
  const colors = useColors();
  const router = useRouter();
  const hasTagIcons = useFeatureFlag("tag-icons");

  const card = (isFirst: boolean, isLast: boolean) => (
    <Background.Content>
      <UnevenRoundedRectangle
        topLeadingRadius={isFirst ? SECTION_RADIUS : 0}
        topTrailingRadius={isFirst ? SECTION_RADIUS : 0}
        bottomLeadingRadius={isLast ? SECTION_RADIUS : 0}
        bottomTrailingRadius={isLast ? SECTION_RADIUS : 0}
        modifiers={[
          foregroundStyle({
            type: "color",
            color: colors.menuListItemBackground,
          }),
          // List rows leave a small gap; joined rows overlap to hide it.
          padding({ top: isFirst ? 0 : -2, bottom: isLast ? 0 : -2 }),
        ]}
      />
    </Background.Content>
  );

  if (row.type === "category") {
    return (
      <HStack
        key={row.key}
        alignment="lastTextBaseline"
        modifiers={[
          ...ROW_MODIFIERS,
          moveDisabled(),
          padding({
            top: row.index === 0 ? 20 : 36,
            bottom: 8,
            leading: 16,
            trailing: 8,
          }),
        ]}
      >
        <Text
          modifiers={[
            font({ size: 13 }),
            foregroundStyle({ type: "color", color: colors.textSecondary }),
            accessibilityAddTraits(["isHeader"]),
          ]}
        >
          {row.category.title}
        </Text>
        <Spacer />
        {/* General can be neither renamed nor deleted. */}
        {row.category.id !== GENERAL_CATEGORY_ID && (
          <Button
            testID={`tag-category-edit-${row.category.id}`}
            label={t("edit")}
            onPress={() =>
              router.push({
                pathname: "/tags/categories/[id]",
                params: { id: row.category.id },
              })
            }
            modifiers={[
              buttonStyle("borderless"),
              font({ size: 15 }),
              tint(colors.tint),
              accessibilityLabel(
                t("tag_category_edit_named", { title: row.category.title })
              ),
            ]}
          />
        )}
      </HStack>
    );
  }

  if (row.type === "empty") {
    return (
      <Background key={row.key} modifiers={ROW_MODIFIERS}>
        <Text
          testID={`tag-category-empty-${row.category.id}`}
          modifiers={[
            font({ size: 15 }),
            foregroundStyle({ type: "color", color: colors.textSecondary }),
            frame({
              maxWidth: Infinity,
              minHeight: 50,
              alignment: "leading",
            }),
            padding({ horizontal: 16 }),
          ]}
        >
          {t("tag_category_empty")}
        </Text>
        {card(true, true)}
      </Background>
    );
  }

  const { tag, isFirst, isLast } = row;
  return (
    <SwipeActions
      key={row.key}
      modifiers={[...ROW_MODIFIERS, moveDisabled(isSearching)]}
    >
      <Background
        modifiers={[
          // The card behind the row takes taps too, also in blank space.
          onTapGesture(() =>
            router.push({ pathname: "/tags/[id]", params: { id: tag.id } })
          ),
          accessibilityElement("combine"),
          accessibilityAddTraits(["isButton"]),
        ]}
      >
        <VStack spacing={0}>
          {/* 1 pt like the other menu rows; a hairline leaves seams. */}
          {!isFirst && (
            <Rectangle
              modifiers={[
                frame({ height: 1 }),
                foregroundStyle({
                  type: "color",
                  color: colors.menuListItemBorder,
                }),
                padding({ horizontal: 16 }),
              ]}
            />
          )}
          <HStack
            testID={`tag-row-${tag.id}`}
            spacing={16}
            modifiers={[
              padding({ leading: hasTagIcons ? 16 : 20, trailing: 16 }),
              frame({ maxWidth: Infinity, minHeight: 50 }),
            ]}
          >
            {hasTagIcons ? (
              <RNHostView matchContents>
                <View collapsable={false}>
                  <TagIcon icon={tag.icon} color={tag.color} size={20} />
                </View>
              </RNHostView>
            ) : (
              <Circle
                modifiers={[
                  frame({ width: 10, height: 10 }),
                  foregroundStyle({
                    type: "color",
                    color: colors.tags[tag.color]?.dot ?? colors.text,
                  }),
                ]}
              />
            )}
            <Text
              modifiers={[
                font({ size: 17 }),
                foregroundStyle({ type: "color", color: colors.text }),
                lineLimit(1),
              ]}
            >
              {tag.title}
            </Text>
            <Spacer />
          </HStack>
        </VStack>
        {card(isFirst, isLast)}
      </Background>
      <TagSwipeActions tag={tag} />
    </SwipeActions>
  );
};

const isCategoryChanged = (tags: Tag[], arrangement: TagArrangement[]) => {
  const categoryById = new Map(tags.map((tag) => [tag.id, tag.categoryId]));
  return arrangement.some(({ categoryId, tagIds }) =>
    tagIds.some((id) => categoryById.get(id) !== categoryId)
  );
};

/**
 * iOS: active tags in a native inset grouped SwiftUI `List`. Same behavior
 * as [tag-category-list.tsx](./tag-category-list.tsx): long-press a tag to
 * drag it, swipe to archive or delete.
 *
 * - General alone: tags are native rows of one section.
 * - More categories: one `ForEach` holds headers and tags, so a tag can be
 *   dragged across a header. SwiftUI cannot move rows between sections, so
 *   these rows draw their own rounded card.
 */
export const TagCategoryList = ({
  header,
  sections,
  query = "",
  hasBottomBar = true,
}: {
  /** React Native content above the first category, inside the list. */
  header?: React.ReactElement;
  /** Native sections above the tags, in place of `header`. */
  sections?: TagListSection[];
  /** Search text from the header search bar. */
  query?: string;
  /** Leave room for a bottom bar, for example `CreateTagAction`. */
  hasBottomBar?: boolean;
}) => {
  const colors = useColors();
  const analytics = useAnalytics();
  const { tags, categories } = useTagsState();
  const { arrangeTags } = useTagsUpdater();

  const activeTags = tags.filter((tag) => !tag.isArchived);
  const categorySections = groupTagsByCategory(activeTags, categories);
  const isSearching = query.trim() !== "";
  const allRows = toTagCategoryRows(
    isSearching ? searchTagSections(categorySections, query) : categorySections
  );
  const showsCategories = hasTagCategories(categories);
  // General alone: no header row. A drag still needs it to read the result.
  const hiddenHeaders = showsCategories
    ? []
    : allRows.filter((row) => row.type === "category");
  const rows = showsCategories
    ? allRows
    : allRows.filter((row) => row.type !== "category");

  const onMove = (sourceIndices: number[], destination: number) => {
    const arrangement = toTagArrangement([
      ...hiddenHeaders,
      ...moveRows(rows, sourceIndices, destination),
    ]);
    analytics.track("tags:tags_arranged", {
      tags_count: activeTags.length,
      categories_count: categories.length,
      category_changed: isCategoryChanged(activeTags, arrangement),
      method: "drag",
    });
    arrangeTags(arrangement);
  };

  return (
    <Host style={{ flex: 1 }} testID="tag-category-list">
      <List
        modifiers={[
          listStyle("insetGrouped"),
          scrollContentBackground("hidden"),
          listRowSpacing(0),
        ]}
      >
        {!isSearching &&
          sections?.map((section) => (
            <Section key={section.key} footer={section.footer}>
              {section.children}
            </Section>
          ))}
        {!isSearching && !sections && header && (
          <VStack modifiers={[...ROW_MODIFIERS, moveDisabled()]}>
            <RNHostView matchContents={{ vertical: true }}>
              <View collapsable={false}>{header}</View>
            </RNHostView>
          </VStack>
        )}
        <Section
          // Category headers are rows here; they bring their own top gap.
          modifiers={showsCategories ? [listSectionSpacing(0)] : undefined}
        >
          <List.ForEach onMove={isSearching ? undefined : onMove}>
            {rows.map((row) =>
              showsCategories ? (
                <CardRow key={row.key} row={row} isSearching={isSearching} />
              ) : (
                <NativeRow key={row.key} row={row} isSearching={isSearching} />
              )
            )}
          </List.ForEach>
        </Section>
        {isSearching && rows.length === 0 && (
          <Text
            testID="tag-search-empty"
            modifiers={[
              ...ROW_MODIFIERS,
              font({ size: 15 }),
              foregroundStyle({ type: "color", color: colors.textSecondary }),
              frame({ maxWidth: Infinity }),
              padding({ all: 32 }),
            ]}
          >
            {t("tags_search_empty")}
          </Text>
        )}
        <Spacer
          modifiers={[
            ...ROW_MODIFIERS,
            frame({ height: hasBottomBar ? 120 : 32 }),
          ]}
        />
      </List>
    </Host>
  );
};
