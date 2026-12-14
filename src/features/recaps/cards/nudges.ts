import type { Tag } from "@/features/tags";

/** Tags the check-in offers: archived tags stay out. */
export const getActiveTags = (tags: Tag[]) =>
  tags.filter((tag) => !tag.isArchived);
