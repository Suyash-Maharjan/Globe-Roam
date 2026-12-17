import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bed,
  CalendarRange,
  Compass,
  MapPin,
  Plane,
  Sparkles,
} from "lucide-react";
import { getDestination, allItems, labelForInterest } from "../data/destinations";
import { articles } from "../data/articles";
import AttractionCard from "../components/AttractionCard";
import StoryCard from "../components/StoryCard";
import SmartImage from "../components/SmartImage";
import BookmarkButton from "../components/BookmarkButton";
import Reveal from "../components/Reveal";
import NotFound from "./NotFound";
import { useWikiImages } from "../hooks/useWikiImages";
import { useAsync } from "../hooks/useAsync";
import { listStories } from "../services/stories";
import ReviewsSection from "../components/ReviewsSection";

function requestsFor(dest) {
  return [
    { id: "__hero", title: dest.wiki, query: `${dest.name} Nepal`, image: dest.image },
    ...allItems(dest).map((i) => ({
      id: i.id,
      title: i.wiki,
      query: i.query || `${i.name} ${dest.name} Nepal`,
      image: i.image,
    })),
  ];
}

export default function DestinationDetail() {
  const { slug } = useParams();
  const dest = getDestination(slug);
  if (!dest) return <NotFound />;
  return <Detail key={dest.slug} dest={dest} />;
}

function Detail({ dest }) {
  const images = useWikiImages(requestsFor(dest));
  const { data: stories } = useAsync(() => listStories({ destination: dest.slug }), `dest-${dest.slug}`);
  const related = [
    ...(stories || []).filter((s) => s.destination === dest.slug).map((s) => ({ ...s, community: true })),
    ...articles.filter((a) => a.destination === dest.slug),
  ].slice(0, 3);

  const places = dest.attractions.map((a) => ({ ...a, kind: "place" }));
  const experiences = dest.activities.map((a) => ({ ...a, kind: "activity" }));

  return (
    <main className="detail-page">
      <section className="detail-hero">
        <SmartImage src={images.__hero} alt={`${dest.name}, Nepal`} className="detail-hero-img" />
        <div className="detail-hero-shade" />
        <div className="detail-hero-content">
          <Link to="/destinations" className="back-link">
            <ArrowLeft size={15} aria-hidden="true" /> All destinations
          </Link>
          <p className="eyebrow">{dest.province.toUpperCase()} PROVINCE · {dest.region.toUpperCase()}</p>
          <h1>{dest.name}</h1>
          <p className="detail-tagline">{dest.tagline}</p>
          <BookmarkButton slug={dest.slug} name={dest.name} variant="pill" />
        </div>
      </section>

      <section className="detail-facts">
        <div>
          <CalendarRange size={20} aria-hidden="true" />
          <h2>Best time</h2>
          <p>{dest.bestTime}</p>
        </div>
        <div>
          <Plane size={20} aria-hidden="true" />
          <h2>Getting there</h2>
          <p>{dest.getThere}</p>
        </div>
        <div>
          <MapPin size={20} aria-hidden="true" />
          <h2>Where &amp; what</h2>
          <p>
            {dest.province} Province, {dest.region} region.{" "}
            {dest.categories.map(labelForInterest).join(" · ")}.
          </p>
        </div>
      </section>

      <Reveal>
        <section className="detail-overview">
          <p className="eyebrow">OVERVIEW</p>
          <h2>About <span>{dest.name}</span></h2>
          {dest.overview.map((p, i) => <p key={i}>{p}</p>)}
          <div className="detail-actions">
            <Link to={`/planner?dest=${dest.slug}`} className="primary-btn">
              <Sparkles size={17} aria-hidden="true" /> Plan a trip here
            </Link>
            <Link to={`/book?tab=hotels&to=${dest.slug}`} className="secondary-btn">
              <Bed size={17} aria-hidden="true" /> Find transport &amp; stays
            </Link>
          </div>
        </section>
      </Reveal>

      <section className="detail-section">
        <div className="section-head">
          <p className="eyebrow">WHAT TO SEE</p>
          <h2>Popular <span>Attractions</span></h2>
        </div>
        <div className="attraction-grid">
          {places.map((p) => (
            <AttractionCard key={p.id} item={p} image={images[p.id]} destName={dest.name} />
          ))}
        </div>
      </section>

      <section className="detail-section detail-section-alt">
        <div className="section-head">
          <p className="eyebrow">WHAT TO DO</p>
          <h2>Experiences &amp; <span>Activities</span></h2>
        </div>
        <div className="attraction-grid">
          {experiences.map((p) => (
            <AttractionCard key={p.id} item={p} image={images[p.id]} destName={dest.name} />
          ))}
        </div>
      </section>

      <section className="detail-section">
        <div className="section-head">
          <p className="eyebrow">GOOD TO KNOW</p>
          <h2>Travel <span>Tips</span></h2>
        </div>
        <ul className="tips-list">
          {dest.tips.map((t) => (
            <li key={t}><Compass size={16} aria-hidden="true" /> {t}</li>
          ))}
        </ul>
        <p className="fine-print">
          Opening hours, fees, permits, flights and road conditions change. Confirm details locally
          or with a registered operator before you travel. Photos are loaded from Wikipedia /
          Wikimedia Commons contributors.
        </p>
      </section>

      <ReviewsSection destination={dest} />

      {related.length > 0 && (
        <section className="detail-section detail-section-alt">
          <div className="section-head">
            <p className="eyebrow">STORIES</p>
            <h2>Read about <span>{dest.name}</span></h2>
          </div>
          <div className="blog-grid">
            {related.map((s) => (
              <StoryCard key={s.id} story={s} image={images.__hero} community={s.community} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
