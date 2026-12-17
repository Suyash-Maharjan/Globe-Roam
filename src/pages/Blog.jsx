import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, PenLine, Search } from "lucide-react";
import { articles, CATEGORIES } from "../data/articles";
import { destinations } from "../data/destinations";
import StoryCard from "../components/StoryCard";
import { useWikiImages } from "../hooks/useWikiImages";
import { useAsync } from "../hooks/useAsync";
import { errorMessage } from "../services/api";
import { listStories } from "../services/stories";
import { useAuth } from "../auth";

const COVER_REQUESTS = destinations.map((d) => ({ id: d.slug, title: d.wiki, query: `${d.name} Nepal`, image: d.image }));
const NEPAL_COVER = { id: "nepal", title: "Nepal", query: "Nepal Himalaya" };
const REQUESTS = [...COVER_REQUESTS, NEPAL_COVER];

function Blog() {
  const { user } = useAuth();
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const images = useWikiImages(REQUESTS);
  const { data: stories, error, loading, reload } = useAsync(listStories, "all");

  const matches = (s) => {
    if (category !== "All" && s.category !== category) return false;
    const q = query.trim().toLowerCase();
    return !q || `${s.title} ${s.summary}`.toLowerCase().includes(q);
  };

  const editorial = useMemo(() => articles.filter(matches), [category, query]); // eslint-disable-line react-hooks/exhaustive-deps
  const community = (stories || []).filter(matches);

  return (
    <main className="blog-page">
      <section className="blog-hero">
        <p className="eyebrow">NEPAL TRAVEL COMMUNITY</p>
        <h1>Stories from the <span>Himalaya &amp; Beyond.</span></h1>
        <p>
          Trekking diaries, hidden places, food, festivals and practical guides, from our editors
          and from travellers like you.
        </p>
        <div className="blog-cta">
          <Link to="/blog/write" className="primary-btn">
            <PenLine size={17} aria-hidden="true" /> Share your story
          </Link>
          {user && (
            <Link to="/profile#stories" className="secondary-btn">
              <BookOpen size={17} aria-hidden="true" /> My stories
            </Link>
          )}
        </div>
      </section>

      <section className="blog-list section">
        <div className="destination-filters">
          <label className="destination-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search stories"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search stories"
            />
          </label>
        </div>
        <div className="region-tabs category-tabs" role="group" aria-label="Filter by category">
          {["All", ...CATEGORIES].map((c) => (
            <button
              key={c}
              type="button"
              className={c === category ? "active" : ""}
              aria-pressed={c === category}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="blog-heading">
          <div>
            <p className="eyebrow">GUIDES &amp; STORIES</p>
            <h2>Globe Roam <span>Editorial</span></h2>
          </div>
        </div>
        {editorial.length === 0 ? (
          <p className="destination-empty">No editorial stories match your filters.</p>
        ) : (
          <div className="blog-grid">
            {editorial.map((a) => (
              <StoryCard key={a.id} story={a} image={images[a.destination]} />
            ))}
          </div>
        )}

        <div className="blog-heading community-heading">
          <div>
            <p className="eyebrow">FROM TRAVELLERS</p>
            <h2>Community <span>Stories</span></h2>
          </div>
          <p>
            Stories shared by travellers, published under their own names.
          </p>
        </div>
        {loading ? (
          <p className="destination-empty">Loading stories…</p>
        ) : error ? (
          <div className="community-empty">
            <p>{errorMessage(error, "Could not load community stories.")}</p>
            <button type="button" className="secondary-btn" onClick={reload}>Try again</button>
          </div>
        ) : community.length === 0 ? (
          <div className="community-empty">
            <p>
              {stories && stories.length > 0
                ? "No community stories match your filters."
                : "No community stories yet. Be the first to share a trip."}
            </p>
            <Link to="/blog/write" className="destination-link">Share your story</Link>
          </div>
        ) : (
          <div className="blog-grid">
            {community.map((s) => (
              <StoryCard key={s.id} story={s} image={images[s.destination]} community />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default Blog;
