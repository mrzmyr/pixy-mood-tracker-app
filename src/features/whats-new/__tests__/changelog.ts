import {
  InAppIdsSchema,
  getAnnouncementId,
  getWhatsNewAction,
  isReviewStepDue,
  parseChangelogFeed,
  pickWhatsNewPost,
} from "../changelog";
import type { ChangelogPost } from "../changelog";

const FEED = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0"><channel><title>Pixy - Changelog</title>
<item>
  <title><![CDATA[New Version coming: want to test it? 🤗]]></title>
  <link>https://pixy.featureos.app/changelog/new-version</link>
  <guid>https://pixy.featureos.app/changelog/new-version</guid>
  <pubDate>Tue, 29 Sep 2026 10:45:16 GMT</pubDate>
  <description><![CDATA[<p>A new version is <strong>ready</strong> &amp; waiting.</p><p><strong>How to join</strong></p><ul><li><p>Email us</p></li><li><p>Tell me your platform:</p><ul><li><p><strong>iPhone:</strong> include your Apple ID.</p></li></ul></li></ul><p>ty &#128156; Moritz</p>]]></description>
</item>
<item>
  <title><![CDATA[Emotion Icons are here!]]></title>
  <link>https://pixy.featureos.app/changelog/emotion-icons</link>
  <pubDate>Fri, 16 Oct 2026 10:37:24 GMT</pubDate>
  <description><![CDATA[<p><img src="https://vault.featureos.app/a.png" alt="Emotion icons: Every emotion now has its own icon."></p><p>Every emotion now has its own icon.</p>]]></description>
</item>
<item>
  <title><![CDATA[Broken date]]></title>
  <link>https://pixy.featureos.app/changelog/broken</link>
  <pubDate>soon</pubDate>
</item>
</channel></rss>`;

const post = (overrides: Partial<ChangelogPost>): ChangelogPost => ({
  id: "https://pixy.featureos.app/changelog/post",
  title: "Post",
  publishedAt: "2026-10-16T10:00:00.000Z",
  imageUrl: null,
  imageAlt: null,
  blocks: [],
  ...overrides,
});

describe("parseChangelogFeed", () => {
  it("reads posts with image, paragraphs, and list items as plain text", () => {
    const [testers, icons, ...rest] = parseChangelogFeed(FEED);

    expect(rest).toHaveLength(0);
    expect(testers.id).toBe("https://pixy.featureos.app/changelog/new-version");
    expect(testers.publishedAt).toBe("2026-09-29T10:45:16.000Z");
    expect(testers.imageUrl).toBeNull();
    expect(testers.blocks).toEqual([
      { text: "A new version is ready & waiting.", isListItem: false },
      { text: "How to join", isListItem: false },
      { text: "Email us", isListItem: true },
      { text: "Tell me your platform:", isListItem: true },
      { text: "iPhone: include your Apple ID.", isListItem: true },
      { text: "ty 💜 Moritz", isListItem: false },
    ]);
    expect(icons.id).toBe("https://pixy.featureos.app/changelog/emotion-icons");
    expect(icons.imageUrl).toBe("https://vault.featureos.app/a.png");
    expect(icons.imageAlt).toBe(
      "Emotion icons: Every emotion now has its own icon."
    );
    expect(icons.blocks).toEqual([
      { text: "Every emotion now has its own icon.", isListItem: false },
    ]);
  });

  it("returns no posts for a body that is no feed", () => {
    expect(parseChangelogFeed("<html>Service unavailable</html>")).toEqual([]);
  });
});

describe("InAppIdsSchema", () => {
  it("keeps FeatureOS posts only; manual cards have no post to show", () => {
    expect(
      InAppIdsSchema.parse([
        { id: "featureos-emotion-icons", title: { en: "Emotion Icons" } },
        { id: "spring-survey", title: { en: "Survey" } },
        { title: { en: "No id" } },
        null,
      ])
    ).toEqual(new Set(["featureos-emotion-icons"]));
    expect(InAppIdsSchema.safeParse({ error: "down" }).success).toBe(false);
  });

  it("matches the card id the website builds from the post slug", () => {
    expect(
      getAnnouncementId(
        post({ id: "https://pixy.featureos.app/changelog/emotion-icons" })
      )
    ).toBe("featureos-emotion-icons");
  });
});

describe("pickWhatsNewPost", () => {
  const now = new Date("2026-10-20T08:00:00.000Z");
  const older = post({ id: "older", publishedAt: "2026-10-01T10:00:00.000Z" });
  const newest = post({
    id: "newest",
    publishedAt: "2026-10-16T10:00:00.000Z",
  });
  const input = {
    posts: [older, newest],
    inAppIds: new Set([getAnnouncementId(older), getAnnouncementId(newest)]),
    doneActions: new Set<string>(),
    firstEntryDate: "2026-09-01",
    now,
  };

  it("picks the newest post for a user with entries before it", () => {
    expect(pickWhatsNewPost(input)).toBe(newest);
  });

  it("never shows a post twice and never falls back to an older one", () => {
    expect(
      pickWhatsNewPost({
        ...input,
        doneActions: new Set([getWhatsNewAction(newest)]),
      })
    ).toBeNull();
  });

  it("picks the newest post with label In-app, never one without", () => {
    expect(
      pickWhatsNewPost({
        ...input,
        inAppIds: new Set([getAnnouncementId(older)]),
      })
    ).toBe(older);
    expect(pickWhatsNewPost({ ...input, inAppIds: new Set() })).toBeNull();
  });

  it("skips a post whose calendar card the user dismissed", () => {
    expect(
      pickWhatsNewPost({
        ...input,
        doneActions: new Set([getAnnouncementId(newest)]),
      })
    ).toBeNull();
  });

  it("skips fresh installs: no entry before the post day", () => {
    expect(pickWhatsNewPost({ ...input, firstEntryDate: null })).toBeNull();
    expect(
      pickWhatsNewPost({ ...input, firstEntryDate: "2026-10-16" })
    ).toBeNull();
  });

  it("skips posts older than 30 days and posts dated in the future", () => {
    expect(
      pickWhatsNewPost({ ...input, now: new Date("2026-11-16T10:00:01.000Z") })
    ).toBeNull();
    expect(
      pickWhatsNewPost({ ...input, now: new Date("2026-10-16T09:00:00.000Z") })
    ).toBeNull();
  });
});

describe("isReviewStepDue", () => {
  const now = new Date("2026-10-20T08:00:00.000Z");

  it("shows the review step until the user rated in the last year", () => {
    expect(isReviewStepDue({ ratedAt: null, now })).toBe(true);
    expect(isReviewStepDue({ ratedAt: "2026-01-01T00:00:00.000Z", now })).toBe(
      false
    );
    expect(isReviewStepDue({ ratedAt: "2025-10-20T08:00:00.000Z", now })).toBe(
      true
    );
  });

  it("keeps the cooldown when the clock moved back", () => {
    expect(isReviewStepDue({ ratedAt: "2027-01-01T00:00:00.000Z", now })).toBe(
      false
    );
  });
});
