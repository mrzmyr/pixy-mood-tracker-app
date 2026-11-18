import noop from "lodash/noop";
import { createContext } from "react";

/**
 * Lets slide content hold the story while the user looks at a detail, for
 * example a person's month on the orbit. Pass the detail's close function to
 * hold, `null` to let go. While held, a tap anywhere on the slide calls it
 * instead of moving to another slide. The player lets go by itself on every
 * slide change.
 */
export const StoryHoldContext =
  createContext<(release: (() => void) | null) => void>(noop);
