import { api } from "./api";

export const REPORT_REASONS = [
  { id: "spam", label: "Spam or advertising" },
  { id: "inappropriate", label: "Inappropriate or offensive" },
  { id: "harassment", label: "Harassment or hate" },
  { id: "misinformation", label: "Misleading or false information" },
  { id: "copyright", label: "Copyright problem" },
  { id: "other", label: "Something else" },
];

// contentId: the story's slug, or the review's id.
export async function submitReport({ contentType, contentId, reason, description }) {
  return api.post("/reports", { contentType, contentId, reason, description });
}

export async function sendContactMessage(values) {
  return api.post("/contact", values);
}
