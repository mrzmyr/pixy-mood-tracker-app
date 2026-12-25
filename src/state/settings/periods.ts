import { z } from "zod";

const BirthControlAnswerSchema = z.enum([
  "no",
  "bleeding",
  "no_bleeding",
  "skipped",
]);

/**
 * Answer to "Do you use hormonal birth control?". `bleeding` and
 * `no_bleeding` mean yes. `no_bleeding` also stands for people who get no
 * period for any other reason. `skipped`: asked, not answered.
 */
export type BirthControl = z.infer<typeof BirthControlAnswerSchema>;

/** Stored or imported answer. Anything malformed counts as not asked. */
export const BirthControlSchema =
  BirthControlAnswerSchema.nullable().catch(null);

/** Stored or imported corrections. Anything malformed counts as none. */
export const PeriodDaysSchema = z
  .record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/u), z.boolean())
  .catch({});
