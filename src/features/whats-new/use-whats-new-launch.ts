import { useNavigation, useRouter } from "expo-router";
import { useEffect, useEffectEvent } from "react";
import { ANNOUNCEMENTS_URL } from "@/constants/api";
import { useAppLock } from "@/features/applock";
import { useLogLoad, useLogState } from "@/features/logs";
import { getItemDate } from "@/lib/log-dates";
import { useFeatureFlag } from "@/state/feature-flags";
import { useSettings, useSettingsLoad } from "@/state/settings";
import {
  CHANGELOG_FEED_URL,
  InAppIdsSchema,
  REVIEW_RATED_ACTION,
  getAnnouncementId,
  getWhatsNewAction,
  isReviewStepDue,
  parseChangelogFeed,
  pickWhatsNewPost,
} from "./changelog";
import type { ChangelogPost } from "./changelog";

// One feed check per app session, after a fetch that was not aborted.
let hasChecked = false;
/** What the launch picked for the What's New screen. */
interface PendingWhatsNew {
  post: ChangelogPost;
  /** No Rate Pixy tap in the cooldown, so the review step follows the post. */
  hasReviewStep: boolean;
}

// Route params cannot carry the post body.
let pending: PendingWhatsNew | null = null;

/** Launch pick for the What's New screen; `null` when opened by deep link. */
export const getPendingWhatsNew = () => pending;

/**
 * Opens What's New once per FeatureOS changelog post with label `In-app`
 * (`pickWhatsNewPost`), and dismisses that post's calendar card: the user
 * has seen it in full. Mount it on the Calendar. Runs once per app session,
 * never over a locked app or another screen. Flag `whats-new`. Offline, or
 * without the announcements endpoint (dev build without website), it does
 * nothing.
 */
export const useWhatsNewLaunch = () => {
  const isEnabled = useFeatureFlag("whats-new");
  const router = useRouter();
  const navigation = useNavigation();
  const { settings, addActionDone } = useSettings();
  const isSettingsReady = useSettingsLoad().status === "ready";
  const isLogsReady = useLogLoad().status === "ready";
  const { isLocked } = useAppLock();
  const logState = useLogState();

  const open = useEffectEvent(
    (posts: ChangelogPost[], inAppIds: Set<string>) => {
      if (isLocked || !navigation.isFocused()) {
        return;
      }
      let firstEntryDate: string | null = null;
      for (const item of logState.items) {
        const date = getItemDate(item);
        if (firstEntryDate === null || date < firstEntryDate) {
          firstEntryDate = date;
        }
      }
      const post = pickWhatsNewPost({
        posts,
        inAppIds,
        doneActions: new Set(
          settings.actionsDone.map((action) => action.title)
        ),
        firstEntryDate,
        now: new Date(),
      });
      if (!post) {
        return;
      }
      pending = {
        post,
        hasReviewStep: isReviewStepDue({
          ratedAt:
            settings.actionsDone.find(
              (action) => action.title === REVIEW_RATED_ACTION
            )?.date ?? null,
          now: new Date(),
        }),
      };
      addActionDone(getWhatsNewAction(post));
      addActionDone(getAnnouncementId(post));
      router.push("/whats-new");
    }
  );

  useEffect(() => {
    if (!isEnabled || !isSettingsReady || !isLogsReady || isLocked) {
      return;
    }
    if (hasChecked) {
      return;
    }
    const controller = new AbortController();

    void (async () => {
      try {
        const [feed, announcements] = await Promise.all([
          fetch(CHANGELOG_FEED_URL, { signal: controller.signal }),
          fetch(ANNOUNCEMENTS_URL, { signal: controller.signal }),
        ]);
        const posts = parseChangelogFeed(await feed.text());
        const inAppIds = InAppIdsSchema.parse(await announcements.json());
        hasChecked = true;
        open(posts, inAppIds);
      } catch {
        // What's New is optional; offline, the calendar opens as usual.
      }
    })();

    return () => {
      controller.abort();
    };
  }, [isEnabled, isSettingsReady, isLogsReady, isLocked]);
};
