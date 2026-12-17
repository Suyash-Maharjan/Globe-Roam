import { z } from "zod";
import { CATEGORIES } from "../../src/data/articles.js";
import { destinationBySlug } from "../../src/data/destinations.js";
import { badRequest } from "./errors.js";

// Keep these in step with src/lib/profile.js and src/services/stories.js on the frontend.
// The server is the source of truth: the frontend checks are only for fast feedback.
export const PRESET_IDS = ["bronze", "forest", "moss", "clay", "dusk", "sand"];
export const STORY_STATUSES = ["draft", "published", "rejected"];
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
  destination: z
    .string({ error: "Choose a destination." })
    // "nepal" is the "Across Nepal (general)" option in the story form.
    .refine((s) => s === "nepal" || Object.hasOwn(destinationBySlug, s), "Choose a destination from the list."),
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

export const statusSchema = z.object({ status: z.enum(STORY_STATUSES, { error: "Invalid status." }) });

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

export function requireDestination(slug) {
  return Object.hasOwn(destinationBySlug, slug);
}
