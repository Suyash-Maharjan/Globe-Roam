import { allItems, destinations } from "../data/destinations";

// Rule-based recommendations from hand-written editorial tags.
// This is NOT based on live popularity data.

const DAY_CAPACITY = 2; // half-day slots per day
const WHEN_ORDER = { morning: 0, any: 1, evening: 2 };

function costFit(cost, budget) {
  if (cost <= budget) return 1;
  if (cost === budget + 1) return -1;
  return -3;
}

function scoreItem(item, interests, budget) {
  const matched = item.tags.filter((t) => interests.includes(t));
  let score = matched.length * 3 + (item.iconic ? 1 : 0) + costFit(item.cost, budget);
  if (!interests.length) score += 1;
  return { ...item, matched, score, overBudget: item.cost > budget };
}

function slotLabel(item, index) {
  if (item.slots >= 2) return "Full day";
  if (item.when === "evening") return "Evening";
  return index === 0 ? "Morning" : "Afternoon";
}

export function buildPlan({ destination, interests, budget, days }) {
  const scored = allItems(destination).map((i) => scoreItem(i, interests, budget));
  const eligible = scored.filter((i) => (i.minDays || 1) <= days);
  const sorted = (list) => [...list].sort((a, b) => b.score - a.score);

  const itinerary = Array.from({ length: days }, (_, i) => ({ day: i + 1, items: [], span: 1 }));
  let startDay = 0;

  // One multi-day trek block, if it matches the traveller's interests.
  const trekCandidates = sorted(
    eligible.filter((i) => (i.minDays || 1) > 1 && (interests.length === 0 || i.matched.length > 0))
  ).sort((a, b) => b.score - a.score || (b.minDays || 0) - (a.minDays || 0));
  const block = trekCandidates[0];
  if (block) {
    itinerary[0] = { day: 1, span: block.minDays, items: [{ ...block, label: `Days 1–${block.minDays}` }] };
    startDay = block.minDays;
  }

  const singles = sorted(eligible.filter((i) => (i.minDays || 1) === 1));
  const free = itinerary.slice(startDay).map((d) => ({ d, left: DAY_CAPACITY }));
  const extras = [];
  singles.forEach((item) => {
    const slot = free.find((f) => f.left >= item.slots);
    if (slot) {
      slot.d.items.push(item);
      slot.left -= item.slots;
    } else {
      extras.push(item);
    }
  });

  free.forEach(({ d }) => {
    d.items.sort((a, b) => WHEN_ORDER[a.when || "any"] - WHEN_ORDER[b.when || "any"]);
    let idx = 0;
    d.items = d.items.map((it) => {
      const label = slotLabel(it, idx);
      if (it.when !== "evening") idx += 1;
      return { ...it, label };
    });
  });

  // Drop the trailing placeholder days that are covered by the trek block.
  const visibleDays = itinerary.filter((d, i) => !(block && i > 0 && i < block.minDays));
  const needsMoreDays = scored
    .filter((i) => (i.minDays || 1) > days && i.matched.length > 0)
    .sort((a, b) => a.minDays - b.minDays)
    .slice(0, 2);

  return {
    itinerary: visibleDays,
    extras: extras.filter((i) => i.matched.length > 0 || !interests.length).slice(0, 6),
    needsMoreDays,
    totalPlaced: visibleDays.reduce((n, d) => n + d.items.length, 0),
  };
}

// For travellers who haven't picked a destination yet.
export function suggestDestinations(interests, budget) {
  return destinations
    .map((d) => {
      const items = allItems(d).map((i) => scoreItem(i, interests, budget));
      const catHits = d.categories.filter((c) => interests.includes(c));
      const itemHits = items.filter((i) => i.matched.length > 0).length;
      return { dest: d, score: catHits.length * 3 + itemHits, matched: catHits };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}
