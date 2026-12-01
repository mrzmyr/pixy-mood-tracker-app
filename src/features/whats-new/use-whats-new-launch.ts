import { useNavigation, useRouter } from "expo-router";
import { useEffect, useEffectEvent } from "react";
import { ANNOUNCEMENTS_URL } from "@/constants/api";
import { useAppLock } from "@/features/applock";
import { useLogLoad, useLogState } from "@/features/logs";
import { getItemDate } from "@/lib/log-dates";
import { useFeatureFlag } from "@/state/feature-flags";
import { useSettings, useSettingsLoad } from "@/state/settings";
import {
  ChangelogPostsSchema,
  REVIEW_RATED_ACTION,
  getWhatsNewAction,
  isReviewStepDue,
  pickWhatsNewPost,
} from "./changelog";
import type { ChangelogPost } from "./changelog";

// One announcements check per app session, after a fetch that was not aborted.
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
 * Opens What's New once per changelog post in the announcements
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

  const open = useEffectEvent((posts: ChangelogPost[]) => {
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
      doneActions: new Set(settings.actionsDone.map((action) => action.title)),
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
    addActionDone(post.id);
    router.push("/whats-new");
  });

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
        const response = await fetch(ANNOUNCEMENTS_URL, {
          signal: controller.signal,
        });
        const posts = ChangelogPostsSchema.parse(await response.json());
        hasChecked = true;
        open(posts);
      } catch {
        // What's New is optional; offline, the calendar opens as usual.
      }
    })();

    return () => {
      controller.abort();
    };
  }, [isEnabled, isSettingsReady, isLogsReady, isLocked]);
};
