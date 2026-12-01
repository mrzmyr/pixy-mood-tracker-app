import { matchesSearch } from "@/lib/search";
import { t } from "@/lib/translation";
import type { Tag, TagCategory } from "./tags-provider";

/**
 * Id of the built-in category. Every tag without a known category belongs
 * here, so it can be neither renamed nor deleted.
 */
export const GENERAL_CATEGORY_ID = "general";

/** General title as listed. Always the default name, never a custom one. */
export const getGeneralCategoryTitle = (categories: TagCategory[]): string =>
  categories.find((category) => category.id === GENERAL_CATEGORY_ID)?.title ??
  t("tag_category_general");

/**
 * True when there is a category besides General. Category UI (list headers,
 * the Categories link, the form picker) shows only then: General alone
 * groups nothing.
 */
export const hasTagCategories = (categories: TagCategory[]): boolean =>
  categories.length > 1;

/** Most categories a user can have, General included. */
export const MAX_TAG_CATEGORIES = 10;

/** Tags with their categories, as stored. */
export interface TagCategoryData {
  tags: Tag[];
  categories: TagCategory[];
}

/** Tags of one category, in display order. */
export interface TagCategorySection {
  category: TagCategory;
  tags: Tag[];
}

/** Tag ids per category in the order a list shows them. */
export interface TagArrangement {
  categoryId: TagCategory["id"];
  tagIds: Tag["id"][];
}

/**
 * Makes stored tag data consistent. Pure.
 *
 * Keeps General as a category (first, when it was missing) with
 * `generalTitle`, and moves tags without a known category into it. Older
 * versions allowed renaming General; that name is dropped. Data from before tag categories has no
 * categories, so all its tags land in General.
 */
export const normalizeTagCategories = (
  tags: Tag[],
  categories: TagCategory[] | undefined,
  generalTitle: string
): TagCategoryData => {
  const known = (categories ?? []).filter(
    (category, index, all) =>
      all.findIndex((other) => other.id === category.id) === index
  );
  const general = { id: GENERAL_CATEGORY_ID, title: generalTitle };
  const withGeneral = known.some(
    (category) => category.id === GENERAL_CATEGORY_ID
  )
    ? known.map((category) =>
        category.id === GENERAL_CATEGORY_ID ? general : category
      )
    : [general, ...known];
  const ids = new Set(withGeneral.map((category) => category.id));

  return {
    categories: withGeneral,
    tags: tags.map((tag) =>
      tag.categoryId && ids.has(tag.categoryId)
        ? tag
        : { ...tag, categoryId: GENERAL_CATEGORY_ID }
    ),
  };
};

/**
 * Splits `tags` into one section per category, in category order. Tags keep
 * their relative order. Empty categories get an empty section. Pure.
 */
export const groupTagsByCategory = (
  tags: Tag[],
  categories: TagCategory[]
): TagCategorySection[] =>
  categories.map((category) => ({
    category,
    tags: tags.filter(
      (tag) => (tag.categoryId ?? GENERAL_CATEGORY_ID) === category.id
    ),
  }));

/**
 * Sections that match a search `query`, ignoring case and accents. A tag
 * matches by its title or by its category title. Sections without a match
 * drop out. A blank query returns `sections` unchanged. Pure.
 */
export const searchTagSections = (
  sections: TagCategorySection[],
  query: string
): TagCategorySection[] => {
  if (query.trim() === "") {
    return sections;
  }
  return sections.flatMap(({ category, tags }) => {
    const matches = matchesSearch(category.title, query)
      ? tags
      : tags.filter((tag) => matchesSearch(tag.title, query));
    return matches.length > 0 ? [{ category, tags: matches }] : [];
  });
};

/**
 * Applies a list arrangement: listed tags take the category and order of
 * `arrangement`. Lists hide some tags (archived ones), so tags missing from
 * `arrangement` keep their category and follow the listed ones. Unknown and
 * repeated ids are ignored. Pure.
 */
export const arrangeTags = (
  tags: Tag[],
  arrangement: TagArrangement[]
): Tag[] => {
  const tagsById = new Map(tags.map((tag) => [tag.id, tag]));
  const arranged: Tag[] = [];
  const seen = new Set<Tag["id"]>();

  for (const { categoryId, tagIds } of arrangement) {
    for (const id of tagIds) {
      const tag = tagsById.get(id);
      if (tag && !seen.has(id)) {
        seen.add(id);
        arranged.push(
          tag.categoryId === categoryId ? tag : { ...tag, categoryId }
        );
      }
    }
  }

  return [...arranged, ...tags.filter((tag) => !seen.has(tag.id))];
};

/**
 * Returns `categories` in the order of `orderedIds`. Categories missing from
 * `orderedIds` follow in their old order. Pure.
 */
export const reorderCategories = (
  categories: TagCategory[],
  orderedIds: TagCategory["id"][]
): TagCategory[] => {
  const rank = new Map(orderedIds.map((id, index) => [id, index]));
  return [...categories].sort(
    (a, b) =>
      (rank.get(a.id) ?? orderedIds.length) -
      (rank.get(b.id) ?? orderedIds.length)
  );
};

/**
 * Arrangement for one category after a reorder of the tags a list shows.
 * Shown tags take the slots shown tags had, in `orderedIds` order. Hidden
 * tags, like archived ones or search misses, keep their slots. Pure.
 */
export const arrangeShownTags = (
  tags: Tag[],
  categoryId: TagCategory["id"],
  orderedIds: Tag["id"][]
): TagArrangement => {
  const shown = new Set(orderedIds);
  const queue = [...orderedIds];
  const tagIds = tags.flatMap((tag) => {
    if ((tag.categoryId ?? GENERAL_CATEGORY_ID) !== categoryId) {
      return [];
    }
    return [shown.has(tag.id) ? (queue.shift() ?? tag.id) : tag.id];
  });
  return { categoryId, tagIds };
};

/** One row of the grouped, sortable tag list. */
export type TagCategoryRow =
  | { type: "category"; key: string; category: TagCategory; index: number }
  | {
      type: "tag";
      key: string;
      tag: Tag;
      isFirst: boolean;
      isLast: boolean;
    }
  | { type: "empty"; key: string; category: TagCategory };

/**
 * Flattens sections into list rows: a header per category, then its tags.
 * Empty categories get a drop target row. Pure.
 */
export const toTagCategoryRows = (
  sections: TagCategorySection[]
): TagCategoryRow[] =>
  sections.flatMap(({ category, tags }, index): TagCategoryRow[] => [
    { type: "category", key: `category:${category.id}`, category, index },
    ...(tags.length === 0
      ? [
          {
            type: "empty" as const,
            key: `empty:${category.id}`,
            category,
          },
        ]
      : tags.map((tag, tagIndex) => ({
          type: "tag" as const,
          key: tag.id,
          tag,
          isFirst: tagIndex === 0,
          isLast: tagIndex === tags.length - 1,
        }))),
  ]);

/**
 * Applies a SwiftUI `onMove` to the rows: moves the rows at `sourceIndices`
 * to `destination`, an index in the list before the move. Pure.
 */
export const moveRows = <T>(
  rows: T[],
  sourceIndices: number[],
  destination: number
): T[] => {
  const sources = new Set(sourceIndices);
  const moved = sourceIndices.map((index) => rows[index]);
  const rest = rows.filter((_, index) => !sources.has(index));
  const insertAt =
    destination - sourceIndices.filter((index) => index < destination).length;
  return [...rest.slice(0, insertAt), ...moved, ...rest.slice(insertAt)];
};

/**
 * Reads the arrangement from rows after a drag: each tag belongs to the
 * nearest category header above it. Tags above the first header join the
 * first category. Pure.
 */
export const toTagArrangement = (rows: TagCategoryRow[]): TagArrangement[] => {
  const arrangement: TagArrangement[] = [];
  const beforeFirstHeader: Tag["id"][] = [];

  for (const row of rows) {
    if (row.type === "category") {
      arrangement.push({ categoryId: row.category.id, tagIds: [] });
    } else if (row.type === "tag") {
      const current = arrangement.at(-1);
      if (current) {
        current.tagIds.push(row.tag.id);
      } else {
        beforeFirstHeader.push(row.tag.id);
      }
    }
  }

  if (arrangement[0]) {
    arrangement[0].tagIds.unshift(...beforeFirstHeader);
  }
  return arrangement;
};

/**
 * Moves one tag a step up or down, the accessibility alternative to
 * dragging. At a category edge the tag moves into the neighbor category.
 * Returns `null` when the tag is already first or last. Pure.
 */
export const moveTag = (
  arrangement: TagArrangement[],
  tagId: Tag["id"],
  offset: -1 | 1
): TagArrangement[] | null => {
  const next = arrangement.map((section) => ({
    ...section,
    tagIds: [...section.tagIds],
  }));
  const sectionIndex = next.findIndex((section) =>
    section.tagIds.includes(tagId)
  );
  if (sectionIndex === -1) {
    return null;
  }
  const { tagIds } = next[sectionIndex];
  const index = tagIds.indexOf(tagId);
  const target = index + offset;

  if (target >= 0 && target < tagIds.length) {
    [tagIds[index], tagIds[target]] = [tagIds[target], tagIds[index]];
    return next;
  }

  const neighbor = next[sectionIndex + offset];
  if (!neighbor) {
    return null;
  }
  tagIds.splice(index, 1);
  if (offset === -1) {
    neighbor.tagIds.push(tagId);
  } else {
    neighbor.tagIds.unshift(tagId);
  }
  return next;
};
