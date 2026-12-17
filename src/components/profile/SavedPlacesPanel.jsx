import { Link } from "react-router-dom";
import { ArrowRight, Bookmark } from "lucide-react";
import SmartImage from "../SmartImage";
import { useSavedPlaces } from "../../hooks/useSavedPlaces";
import { useWikiImages } from "../../hooks/useWikiImages";
import { getDestination } from "../../data/destinations";

export default function SavedPlacesPanel() {
  const { items, remove, loading, failed } = useSavedPlaces();
  const dests = items.map((i) => getDestination(i.slug));
  const images = useWikiImages(
    dests.map((d) => ({ id: d.slug, title: d.wiki, query: `${d.name} Nepal`, image: d.image }))
  );

  return (
    <div className="profile-panel">
      <div className="profile-panel-head">
        <h2>My Saved <span>Places</span></h2>
        <Link to="/destinations" className="secondary-btn">Browse destinations</Link>
      </div>

      {loading ? (
        <p className="destination-empty">Loading saved places…</p>
      ) : failed ? (
        <p className="field-error" role="alert">Could not load your saved places. Refresh the page to try again.</p>
      ) : dests.length === 0 ? (
        <div className="community-empty">
          <p>You have not saved any places yet. Tap the bookmark on a destination to keep it here.</p>
          <Link to="/destinations" className="destination-link">Discover destinations</Link>
        </div>
      ) : (
        <div className="saved-grid">
          {dests.map((d) => (
            <article className="saved-card" key={d.slug}>
              <div className="saved-image">
                <SmartImage src={images[d.slug]} alt={`${d.name}, Nepal`} />
              </div>
              <div className="saved-body">
                <h3>{d.name}</h3>
                <p>{d.short}</p>
                <div className="saved-actions">
                  <Link to={`/destinations/${d.slug}`} className="destination-link" aria-label={`View ${d.name}`}>
                    View destination <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                  <button type="button" className="story-delete" onClick={() => remove(d.slug)} aria-label={`Remove ${d.name} from saved places`}>
                    <Bookmark size={15} fill="currentColor" aria-hidden="true" /> Remove
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
