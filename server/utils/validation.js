import { z } from "zod";
import { CATEGORIES } from "../../src/data/articles.js";
import { INTERESTS, REGION_TYPES } from "../../src/data/destinations.js";
import { badRequest } from "./errors.js";

// Keep these in step with src/lib/profile.js and src/services/stories.js on the frontend.
// The server is the source of truth: the frontend checks are only for fast feedback.
export const PRESET_IDS = ["bronze", "forest", "moss", "clay", "dusk", "sand"];
export const STORY_STATUSES = ["draft", "pending", "published", "rejected"];
// eslint-disable-next-line no-control-regex
export const hasControlChars = (s) => /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s);

const collapse = (s) => s.replace(/\s+/g, " ").trim();

export const nameSchema = z
  .string({ error: "Name is required." })
  .transform(collapse)
  .pipe(
    z
      .string()
      .min(2, "Display name must be at least 2 characters.")
      .max(40, "Display name must be at most 40 characters.")
      .refine((s) => !hasControlChars(s), "Name contains invalid characters.")
  );

export const emailSchema = z
  .string({ error: "Email is required." })
  .trim()
  .toLowerCase()
  .pipe(z.string().max(254, "Email is too long.").pipe(z.email("Enter a valid email address.")));

export const passwordSchema = z
  .string({ error: "Password is required." })
  .min(8, "Password must be at least 8 characters.")
  // bcrypt only uses the first 72 bytes, so longer passwords would be silently truncated.
  .refine((s) => Buffer.byteLength(s, "utf8") <= 72, "Password must be at most 72 bytes.");

export function isHttpUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

// "" | "preset:<id>" | http(s) URL
export const avatarSchema = z
  .string()
  .trim()
  .max(500, "Picture link is too long.")
  .refine(
    (s) => s === "" || (s.startsWith("preset:") ? PRESET_IDS.includes(s.slice(7)) : isHttpUrl(s)),
    "Enter a valid image link starting with https:// (or leave it blank)."
  );

const optionalImage = z
  .string()
  .trim()
  .max(500, "Image link is too long.")
  .refine((s) => s === "" || isHttpUrl(s), "Enter a valid image link starting with https:// (or leave it blank).")
  .default("");

const plain = (s) => s.replace(/\r\n/g, "\n");

export const registerSchema = z.object({ name: nameSchema, email: emailSchema, password: passwordSchema });
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string({ error: "Password is required." }).min(1, "Password is required.").max(200),
});
export const profileSchema = z.object({
  name: nameSchema,
  profilePicture: avatarSchema.default(""),
});
export const passwordChangeSchema = z.object({
  currentPassword: z.string({ error: "Current password is required." }).min(1, "Current password is required.").max(200),
  newPassword: passwordSchema,
});

export const storySchema = z.object({
  title: z.string({ error: "Title is required." }).trim().min(5, "Title must be at least 5 characters.").max(120, "Title must be at most 120 characters."),
  // Checked against the destinations table by the controller ("nepal" = "Across Nepal").
  destination: z.string({ error: "Choose a destination." }).min(1, "Choose a destination.").max(60),
  category: z.string({ error: "Choose a category." }).refine((s) => CATEGORIES.includes(s), "Choose a category from the list."),
  summary: z.string({ error: "Short description is required." }).transform((s) => collapse(s)).pipe(
    z.string().min(20, "Short description must be at least 20 characters.").max(240, "Short description must be at most 240 characters.")
  ),
  content: z
    .string({ error: "Article is required." })
    .transform((s) => plain(s).trim())
    .pipe(
      z
        .string()
        .min(200, "Article must be at least 200 characters.")
        .max(20000, "Article must be at most 20000 characters.")
        .refine((s) => !hasControlChars(s), "Article contains invalid characters.")
    ),
  coverImage: optionalImage,
  status: z.enum(["draft", "published"], { error: "Status must be draft or published." }).default("published"),
});

export const statusSchema = z.object({
  status: z.enum(STORY_STATUSES, { error: "Invalid status." }),
  note: z.string().transform(collapse).pipe(z.string().max(300, "Note must be at most 300 characters.")).default(""),
});

export const reviewSchema = z.object({
  rating: z.number({ error: "Choose a rating from 1 to 5." }).int("Choose a rating from 1 to 5.").min(1, "Choose a rating from 1 to 5.").max(5, "Choose a rating from 1 to 5."),
  comment: z
    .string()
    .transform((s) => plain(s).trim())
    .pipe(
      z
        .string()
        .max(1500, "Review must be at most 1500 characters.")
        .refine((s) => !hasControlChars(s), "Review contains invalid characters.")
    )
    .default(""),
});

// Express middleware: parses req.body with a zod schema, replacing it with the clean value.
export function validate(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      const fields = {};
      for (const issue of result.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!fields[key]) fields[key] = issue.message;
      }
      return next(badRequest("Please fix the highlighted fields.", fields));
    }
    req.body = result.data;
    next();
  };
}

// ---- Admin and moderation schemas -------------------------------------------------------

export const REPORT_REASONS = ["spam", "inappropriate", "harassment", "misinformation", "copyright", "other"];

export const reportSchema = z.object({
  contentType: z.enum(["story", "review"], { error: "Choose what you are reporting." }),
  contentId: z.string({ error: "Missing content." }).min(1).max(120),
  reason: z.enum(REPORT_REASONS, { error: "Choose a reason." }),
  description: z.string().transform((s) => plain(s).trim()).pipe(z.string().max(500, "Description must be at most 500 characters.")).default(""),
});

export const reportStatusSchema = z.object({
  status: z.enum(["open", "reviewing", "resolved", "dismissed"], { error: "Invalid status." }),
  note: z.string().transform(collapse).pipe(z.string().max(300, "Note must be at most 300 characters.")).default(""),
});

export const contactSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  subject: z.string({ error: "Subject is required." }).transform(collapse).pipe(z.string().min(3, "Subject must be at least 3 characters.").max(120, "Subject must be at most 120 characters.")),
  message: z.string({ error: "Message is required." }).transform((s) => plain(s).trim()).pipe(
    z.string().min(10, "Message must be at least 10 characters.").max(3000, "Message must be at most 3000 characters.").refine((s) => !hasControlChars(s), "Message contains invalid characters.")
  ),
});

export const messageStatusSchema = z.object({ status: z.enum(["new", "read", "resolved"], { error: "Invalid status." }) });
export const userStatusSchema = z.object({ isActive: z.boolean({ error: "isActive must be true or false." }) });
export const settingsSchema = z.object({ requireStoryApproval: z.boolean({ error: "requireStoryApproval must be true or false." }) });
export const activeSchema = z.object({ isActive: z.boolean({ error: "isActive must be true or false." }) });

const interestId = z.enum(INTERESTS.map((i) => i.id), { error: "Unknown interest." });
const text = (label, max, min = 0) =>
  z.string({ error: `${label} is required.` }).transform(collapse).pipe(z.string().min(min, `${label} is required.`).max(max, `${label} must be at most ${max} characters.`));
const optText = (max) => z.string().transform(collapse).pipe(z.string().max(max, `Must be at most ${max} characters.`)).default("");
const optImage = z.string().trim().max(500, "Image link is too long.").refine((v) => v === "" || isHttpUrl(v), "Enter a valid http(s) image link (or leave blank).").default("");
const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// Optional text fields that are blank are left out, so edited records stay identical in shape to the seed data.
const compact = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "" && v !== undefined));

const itemSchema = z.object({
  id: z.string().regex(slugPattern, "Item id: lowercase letters, numbers and dashes.").max(60),
  name: text("Item name", 100, 2),
  wiki: optText(200),
  image: optImage,
  desc: text("Item description", 800, 10),
  tags: z.array(interestId).max(6).default([]),
  cost: z.number().int().min(1).max(4).default(1),
  slots: z.union([z.literal(0.5), z.literal(1), z.literal(2)]).default(1),
  when: z.enum(["", "morning", "evening"]).optional().transform((v) => v || undefined),
  iconic: z.boolean().optional(),
  visit: optText(60),
  fee: optText(100),
  tip: optText(300),
  query: optText(100),
  minDays: z.number().int().min(1).max(14).optional(),
}).transform(compact);

const items = (label) =>
  z.array(itemSchema).max(40, `At most 40 ${label}.`).refine((a) => new Set(a.map((x) => x.id)).size === a.length, `Each ${label} item needs a unique id.`).default([]);

export const destinationSchema = z.object({
  slug: z.string({ error: "URL name is required." }).regex(slugPattern, "URL name: lowercase letters, numbers and dashes only.").max(60),
  name: text("Name", 80, 2),
  province: text("Province", 60, 2),
  region: z.enum(REGION_TYPES, { error: "Choose Himalaya, Hill or Terai." }),
  categories: z.array(interestId).min(1, "Choose at least one category.").max(6),
  wiki: optText(200),
  image: optImage,
  tagline: text("Tagline", 200, 5),
  short: text("Short description", 400, 10),
  overview: z.array(z.string().transform((s) => plain(s).trim()).pipe(z.string().min(10, "Each paragraph needs at least 10 characters.").max(2000))).min(1, "Add at least one paragraph.").max(6),
  bestTime: optText(400),
  getThere: optText(600),
  airport: z.string().trim().toUpperCase().pipe(z.string().regex(/^([A-Z]{3})?$/, "Airport code is 3 letters (or blank).")).default(""),
  tips: z.array(text("Tip", 300, 2)).max(10).default([]),
  attractions: items("attractions"),
  activities: items("activities"),
}).transform(compact);
