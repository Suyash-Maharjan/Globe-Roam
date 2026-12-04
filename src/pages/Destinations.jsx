
import { useMemo, useState } from "react";
import { ArrowRight, MapPin, Search } from "lucide-react";

const destinations = [
  {
    name: "Nepal",
    country: "ASIA",
    description: "Discover the Himalayas, peaceful lakes and breathtaking mountain landscapes.",
    image: "https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=900"
  },
  {
    name: "Japan",
    country: "ASIA",
    description: "Experience a beautiful blend of ancient traditions and modern life.",
    image: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=900"
  },
  {
    name: "Italy",
    country: "EUROPE",
    description: "Explore historic architecture, charming streets and Italian culture.",
    image: "https://images.unsplash.com/photo-1516483638261-f4dbaf036963?w=900"
  },
  {
    name: "Peru",
    country: "SOUTH AMERICA",
    description: "Explore ancient wonders and spectacular landscapes.",
    image: "https://images.unsplash.com/photo-1526392060635-9d6019884377?w=900"
  },
  {
    name: "New Zealand",
    country: "OCEANIA",
    description: "Discover incredible mountains, lakes and natural beauty.",
    image: "https://images.unsplash.com/photo-1469521669194-babb45599def?w=900"
  },
  {
    name: "Morocco",
    country: "AFRICA",
    description: "Experience colourful markets, deserts and rich traditions.",
    image: "https://images.unsplash.com/photo-1539020140153-e479b8c22e70?w=900"
  },
  {
    name: "Australia",
    country: "OCEANIA",
    description: "Enjoy beautiful coastlines, vibrant cities and unique wildlife.",
    image: "https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?w=900"
  }
];

const regions = ["ALL", ...new Set(destinations.map((d) => d.country))];

function Destinations() {
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("ALL");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return destinations.filter(
      (d) =>
        (region === "ALL" || d.country === region) &&
        (!q ||
          d.name.toLowerCase().includes(q) ||
          d.description.toLowerCase().includes(q))
    );
  }, [query, region]);

  return (
    <main className="destinations-page">
      <section className="destination-hero">
        <p className="eyebrow">EXPLORE • DISCOVER • EXPERIENCE</p>
        <h1>Discover Your Next <span>Adventure.</span></h1>
        <p>
          From breathtaking mountains to beautiful coastlines,
          find the destination that inspires your next journey.
        </p>
      </section>

      <section className="destination-list section">
        <div className="destination-heading">
          <div>
            <p className="eyebrow">EXPLORE THE WORLD</p>
            <h2>Popular <span>Destinations</span></h2>
          </div>
          <p>Find inspiration for your next unforgettable journey.</p>
        </div>

        <div className="destination-filters">
          <label className="destination-search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Search destinations..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search destinations"
            />
          </label>

          <div className="region-tabs" role="group" aria-label="Filter by region">
            {regions.map((r) => (
              <button
                key={r}
                type="button"
                className={r === region ? "active" : ""}
                aria-pressed={r === region}
                onClick={() => setRegion(r)}
              >
                {r === "ALL" ? "All" : r}
              </button>
            ))}
          </div>
        </div>

        {visible.length === 0 && (
          <p className="destination-empty">
            No destinations match your search. Try something else.
          </p>
        )}

        <div className="destination-grid">
          {visible.map((place) => (
            <article className="destination-card" key={place.name}>
              <div className="destination-image">
                <img
                  src={place.image}
                  alt={`Scenery of ${place.name}`}
                  loading="lazy"
                />
                <span className="destination-country">
                  <MapPin size={13} /> {place.country}
                </span>
              </div>

              <div className="destination-info">
                <h3>{place.name}</h3>
                <p>{place.description}</p>
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(
                    `Travel guide to ${place.name}`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="destination-link"
                >
                  Explore <ArrowRight size={16} />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

export default Destinations;
