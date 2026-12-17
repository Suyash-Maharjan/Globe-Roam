import { destinationBySlug } from "../data/destinations";

export const ACROSS_NEPAL = "nepal";

export function destinationName(slug) {
  if (slug === ACROSS_NEPAL) return "Across Nepal";
  return destinationBySlug[slug]?.name || "Nepal";
}
