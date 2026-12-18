import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import {
  destinations,
  PROVINCES,
  REGION_TYPES,
  CATEGORY_IDS,
  labelForInterest,
} from "../data/destinations";
import DestinationCard from "../components/DestinationCard";
import { useWikiImages } from "../hooks/useWikiImages";


function Destinations() {
  const [query, setQuery] = useState("");
  const [province, setProvince] = useState("All");
  const [region, setRegion] = useState("All");
  const [category, setCategory] = useState("all");
  const imageRequests = useMemo(
    () => destinations.map((d) => ({ id: d.slug, title: d.wiki, query: `${d.name} Nepal`, image: d.image })),
    []
  );
  const images = useWikiImages(imageRequests);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return destinations.filter((d) => {
      if (province !== "All" && d.province !== province) return false;
      if (region !== "All" && d.region !== region) return false;
      if (category !== "all" && !d.categories.includes(category)) return false;
      if (!q) return true;
      const haystack = [
        d.name,
        d.short,
        d.province,
        d.region,
        ...d.attractions.map((a) => a.name),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [query, province, region, category]);

  const filtersActive = query || province !== "All" || region !== "All" || category !== "all";

  function clearAll() {
    setQuery("");
    setProvince("All");
    setRegion("All");
    setCategory("all");
  }

  return (
    <main className="destinations-page">
      <section className="destination-hero">
        <p className="eyebrow">EXPLORE • DISCOVER • EXPERIENCE</p>
        <h1>Discover Your Next <span>Nepal Adventure.</span></h1>
        <p>
          From Himalayan trails and sacred lakes to Terai jungles and ancient
          Newar cities, find the part of Nepal that inspires your journey.
        </p>
      </section>

      <section className="destination-list section">
        <div className="destination-heading">
          <div>
            <p className="eyebrow">EXPLORE NEPAL</p>
            <h2>Popular <span>Destinations</span></h2>
          </div>
          <p>Search by place or attraction, or filter by province, region and travel style.</p>
        </div>

        <div className="destination-filters">
          <label className="destination-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search destinations or attractions, e.g. Phewa Lake"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search destinations"
            />
          </label>

          <div className="filter-selects">
            <label>
              <span>Province</span>
              <select value={province} onChange={(e) => setProvince(e.target.value)}>
                <option>All</option>
                {PROVINCES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </label>
            <label>
              <span>Region</span>
              <select value={region} onChange={(e) => setRegion(e.target.value)}>
                <option>All</option>
                {REGION_TYPES.map((r) => <option key={r}>{r}</option>)}
              </select>
            </label>
          </div>
        </div>

        <div className="region-tabs category-tabs" role="group" aria-label="Filter by travel category">
          {["all", ...CATEGORY_IDS].map((c) => (
            <button
              key={c}
              type="button"
              className={c === category ? "active" : ""}
              aria-pressed={c === category}
              onClick={() => setCategory(c)}
            >
              {c === "all" ? "All" : labelForInterest(c)}
            </button>
          ))}
        </div>

        <p className="result-count" aria-live="polite">
          Showing {visible.length} of {destinations.length} destinations
          {filtersActive && (
            <button type="button" className="clear-filters" onClick={clearAll}>
              <X size={13} aria-hidden="true" /> Clear filters
            </button>
          )}
        </p>

        {visible.length === 0 && (
          <p className="destination-empty">
            No destinations match your search. Try different words or clear the filters.
          </p>
        )}

        <div className="destination-grid">
          {visible.map((d) => (
            <DestinationCard key={d.slug} dest={d} image={images[d.slug]} />
          ))}
        </div>
      </section>
    </main>
  );
}

export default Destinations;
