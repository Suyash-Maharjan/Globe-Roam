import { Link } from "react-router-dom";
import { ArrowRight, MapPin } from "lucide-react";
import SmartImage from "./SmartImage";
import BookmarkButton from "./BookmarkButton";

export default function DestinationCard({ dest, image }) {
  return (
    <article className="destination-card">
      <div className="destination-image">
        <SmartImage src={image} alt={`${dest.name}, Nepal`} />
        <BookmarkButton slug={dest.slug} name={dest.name} />
        <span className="destination-country">
          <MapPin size={13} aria-hidden="true" /> {dest.province.toUpperCase()}
        </span>
      </div>

      <div className="destination-info">
        <h3>{dest.name}</h3>
        <p>{dest.short}</p>
        <Link
          to={`/destinations/${dest.slug}`}
          className="destination-link"
          aria-label={`Explore ${dest.name}`}
        >
          Explore <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
