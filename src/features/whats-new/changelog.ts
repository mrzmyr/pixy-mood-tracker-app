import { z } from "zod";

/**
 * FeatureOS changelog feed: title, image, and text of the posts. Only posts
 * with label `In-app` open What's New ({@link InAppIdsSchema}).
 */
export const CHANGELOG_FEED_URL =
  "https://pixy.featureos.app/rss/changelog.xml";

/** Posts older than this never open What's New. */
export const WHATS_NEW_MAX_AGE_DAYS = 30;

/**
 * Days between two ratings from the review step. Inside the cooldown the
 * What's New screen ends after the post.
 */
export const REVIEW_COOLDOWN_DAYS = 365;

/** Done action of a Rate Pixy tap on the review step. Its date starts the cooldown. */
export const REVIEW_RATED_ACTION = "whats_new:review_rated";

const DAY_MS = 24 * 60 * 60 * 1000;

/** One paragraph of a post. List items keep their bullet in the screen. */
export interface ChangelogBlock {
  text: string;
  isListItem: boolean;
}

/** One FeatureOS changelog post, English only. */
export interface ChangelogPost {
  /** Post URL. Stable per post. */
  id: string;
  title: string;
  /** ISO 8601. */
  publishedAt: string;
  /** First image of the post body. */
  imageUrl: string | null;
  imageAlt: string | null;
  blocks: ChangelogBlock[];
}

const ENTITIES = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["nbsp", " "],
]);

const decodeEntities = (text: string) =>
  text.replaceAll(
    /&(?<code>#x?[0-9a-f]+|[a-z]+);/giu,
    (match, code: string) => {
      if (!code.startsWith("#")) {
        return ENTITIES.get(code.toLowerCase()) ?? match;
      }
      const isHex = code[1]?.toLowerCase() === "x";
      const value = isHex
        ? Number.parseInt(code.slice(2), 16)
        : Number(code.slice(1));
      return Number.isNaN(value) ? match : String.fromCodePoint(value);
    }
  );

const toPlainText = (html: string) =>
  decodeEntities(html.replaceAll(/<[^>]*>/gu, " "))
    .replaceAll(/\s+/gu, " ")
    .trim();

/** Text of `<name>`, with or without CDATA. */
const readTag = (xml: string, name: string): string | null => {
  const groups = new RegExp(
    `<${name}>(?:<!\\[CDATA\\[(?<cdata>[\\s\\S]*?)\\]\\]>|(?<plain>[\\s\\S]*?))</${name}>`,
    "u"
  ).exec(xml)?.groups;
  if (!groups) {
    return null;
  }
  return (groups.cdata ?? groups.plain ?? "").trim();
};

const readAttribute = (tag: string, name: string): string | null => {
  const value = new RegExp(`\\s${name}="(?<value>[^"]*)"`, "u").exec(tag)
    ?.groups?.value;
  return value === undefined ? null : decodeEntities(value);
};

/**
 * First image and the `<p>` paragraphs of a post body. A paragraph inside
 * `<li>` is a list item. Other markup is dropped.
 */
export const parsePostBody = (
  html: string
): Pick<ChangelogPost, "imageUrl" | "imageAlt" | "blocks"> => {
  const image = /<img\b[^>]*>/iu.exec(html)?.[0] ?? null;
  const blocks: ChangelogBlock[] = [];
  const tagPattern = /<(?<slash>\/?)(?<name>p|li)\b[^>]*>/giu;
  let listDepth = 0;
  let paragraphStart = -1;
  let isListItem = false;

  for (
    let match = tagPattern.exec(html);
    match !== null;
    match = tagPattern.exec(html)
  ) {
    const isClosing = match.groups?.slash === "/";
    const name = match.groups?.name.toLowerCase();
    if (name === "li") {
      listDepth = Math.max(0, listDepth + (isClosing ? -1 : 1));
    } else if (!isClosing) {
      paragraphStart = match.index + match[0].length;
      isListItem = listDepth > 0;
    } else if (paragraphStart >= 0) {
      const text = toPlainText(html.slice(paragraphStart, match.index));
      if (text !== "") {
        blocks.push({ text, isListItem });
      }
      paragraphStart = -1;
    }
  }

  return {
    imageUrl: image ? readAttribute(image, "src") : null,
    imageAlt: image ? readAttribute(image, "alt") : null,
    blocks,
  };
};

/**
 * Posts of the FeatureOS RSS feed, in feed order. Items without link,
 * title, or a valid date are dropped.
 */
export const parseChangelogFeed = (xml: string): ChangelogPost[] => {
  const posts: ChangelogPost[] = [];
  const itemPattern = /<item>(?<item>[\s\S]*?)<\/item>/gu;

  for (
    let match = itemPattern.exec(xml);
    match !== null;
    match = itemPattern.exec(xml)
  ) {
    const item = match.groups?.item ?? "";
    const id = readTag(item, "guid") || readTag(item, "link");
    const title = readTag(item, "title");
    const date = new Date(readTag(item, "pubDate") ?? "");
    if (!id || !title || Number.isNaN(date.getTime())) {
      continue;
    }
    posts.push({
      id,
      title: decodeEntities(title),
      publishedAt: date.toISOString(),
      ...parsePostBody(readTag(item, "description") ?? ""),
    });
  }

  return posts;
};

/** Announcement id prefix of FeatureOS posts with label `In-app`. */
const IN_APP_ID_PREFIX = "featureos-";

const AnnouncementIdSchema = z.object({ id: z.string() });

/**
 * Ids of the FeatureOS posts with label `In-app` in the response of
 * `ANNOUNCEMENTS_URL`, like `featureos-emotion-icons`. Manual announcements
 * have no post to show and are skipped. A body that is no array fails.
 */
export const InAppIdsSchema = z.array(z.unknown()).transform(
  (items) =>
    new Set(
      items.flatMap((item) => {
        const parsed = AnnouncementIdSchema.safeParse(item);
        return parsed.success && parsed.data.id.startsWith(IN_APP_ID_PREFIX)
          ? [parsed.data.id]
          : [];
      })
    )
);

/**
 * Id of the calendar card for `post`. The website builds it from the post
 * slug, the last segment of the post URL.
 */
export const getAnnouncementId = (post: ChangelogPost) =>
  `${IN_APP_ID_PREFIX}${post.id.split("/").findLast(Boolean) ?? ""}`;

/** Done action that marks `post` as shown. */
export const getWhatsNewAction = (post: ChangelogPost) =>
  `whats_new:${post.id}`;

/**
 * Post for the What's New screen, or `null`. Only the newest post with label
 * `In-app` counts: not shown before, its calendar card not dismissed,
 * published in the last {@link WHATS_NEW_MAX_AGE_DAYS} days, and the user
 * has an entry from before that day. A fresh install has none, so it never
 * sees news from before it existed.
 */
export const pickWhatsNewPost = ({
  posts,
  inAppIds,
  doneActions,
  firstEntryDate,
  now,
}: {
  posts: ChangelogPost[];
  /** From {@link InAppIdsSchema}. */
  inAppIds: Set<string>;
  doneActions: Set<string>;
  /** Local day of the oldest entry, `YYYY-MM-DD`. `null` without entries. */
  firstEntryDate: string | null;
  now: Date;
}): ChangelogPost | null => {
  const [newest] = posts
    .filter((post) => inAppIds.has(getAnnouncementId(post)))
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  if (
    !newest ||
    doneActions.has(getWhatsNewAction(newest)) ||
    doneActions.has(getAnnouncementId(newest))
  ) {
    return null;
  }
  const age = now.getTime() - Date.parse(newest.publishedAt);
  if (age < 0 || age > WHATS_NEW_MAX_AGE_DAYS * DAY_MS) {
    return null;
  }
  const publishedDay = newest.publishedAt.slice(0, 10);
  if (firstEntryDate === null || firstEntryDate >= publishedDay) {
    return null;
  }
  return newest;
};

/**
 * The review step follows the post: no Rate Pixy tap in the last
 * {@link REVIEW_COOLDOWN_DAYS} days. A tap dated in the future (clock moved
 * back) keeps the cooldown.
 */
export const isReviewStepDue = ({
  ratedAt,
  now,
}: {
  ratedAt: string | null;
  now: Date;
}): boolean => {
  if (ratedAt === null) {
    return true;
  }
  const age = now.getTime() - Date.parse(ratedAt);
  return Number.isNaN(age) || age >= REVIEW_COOLDOWN_DAYS * DAY_MS;
};
