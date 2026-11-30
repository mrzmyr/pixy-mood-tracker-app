import {
  ChangelogPostsSchema,
  getWhatsNewAction,
  isReviewStepDue,
  pickWhatsNewPost,
} from "../changelog";
import type { ChangelogPost } from "../changelog";

const ANNOUNCEMENTS = [
  {
    id: "changelog-new-version",
    title: { en: "New Version coming: want to test it?" },
    url: "https://pixy.day/changelog/new-version",
    date: "2026-09-29T10:45:16.000Z",
    html: `<p>A new version is <strong>ready</strong> &amp; waiting.</p><p><strong>How to join</strong></p><ul><li><p>Email us</p></li><li><p>Tell me your platform:</p><ul><li><p><strong>iPhone:</strong> include your Apple ID.</p></li></ul></li></ul><p>ty &#128156; Moritz</p>`,
  },
  {
    id: "changelog-emotion-icons",
    title: { en: "Emotion Icons are here!" },
    url: "https://pixy.day/changelog/emotion-icons",
    date: "2026-10-16T10:37:24.000Z",
    html: `<p><img src="https://pixy.day/changelog/emotion-icons/cover.png" alt="Emotion icons: Every emotion now has its own icon."></p><p>Every emotion now has its own icon.</p>`,
  },
  {
    id: "spring-survey",
    title: { en: "Card only" },
    url: "https://pixy.day/survey",
    date: "2026-10-18T00:00:00.000Z",
  },
  {
    id: "broken-date",
    title: { en: "Broken" },
    date: "soon",
    html: "<p>x</p>",
  },
  null,
];

const post = (overrides: Partial<ChangelogPost>): ChangelogPost => ({
  id: "changelog-post",
  title: "Post",
  publishedAt: "2026-10-16T10:00:00.000Z",
  imageUrl: null,
  imageAlt: null,
  blocks: [],
  ...overrides,
});

describe("ChangelogPostsSchema", () => {
  it("reads posts with image, paragraphs, and list items as plain text", () => {
    const [testers, icons, ...rest] = ChangelogPostsSchema.parse(ANNOUNCEMENTS);

    expect(rest).toHaveLength(0);
    expect(testers.id).toBe("changelog-new-version");
    expect(testers.title).toBe("New Version coming: want to test it?");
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
    expect(icons.imageUrl).toBe(
      "https://pixy.day/changelog/emotion-icons/cover.png"
    );
    expect(icons.imageAlt).toBe(
      "Emotion icons: Every emotion now has its own icon."
    );
    expect(icons.blocks).toEqual([
      { text: "Every emotion now has its own icon.", isListItem: false },
    ]);
  });

  it("fails for a body that is no array, so the launch does nothing", () => {
    expect(ChangelogPostsSchema.safeParse({ error: "down" }).success).toBe(
      false
    );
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

  it("skips a post whose calendar card the user dismissed", () => {
    expect(
      pickWhatsNewPost({
        ...input,
        doneActions: new Set([newest.id]),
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
