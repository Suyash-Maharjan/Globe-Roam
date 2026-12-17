import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, MapPin, User } from "lucide-react";
import SmartImage from "./SmartImage";
import { formatDate, safeImageUrl } from "../lib/text";
import { destinationName } from "../lib/names";

// `story` shape: { id, title, summary, category, destination, date|createdAt, author|authorName, coverImage? }
export default function StoryCard({ story, image, community = false }) {
  const date = story.date || story.createdAt;
  const author = story.author || story.authorName;
  const cover = safeImageUrl(story.coverImage) || image;

  return (
    <article className="blog-card">
      <div className="blog-image">
        <SmartImage
          src={cover}
          alt={`Cover image for ${story.title}`}
          referrerPolicy="no-referrer"
        />
        <span className="blog-category">{story.category}</span>
      </div>

      <div className="blog-info">
        <p className="blog-date">
          <CalendarDays size={14} aria-hidden="true" /> {formatDate(date)}
        </p>

        <h3>{story.title}</h3>
        <p>{story.summary}</p>

        <p className="blog-meta">
          <span><MapPin size={13} aria-hidden="true" /> {destinationName(story.destination)}</span>
          <span><User size={13} aria-hidden="true" /> {author}{community ? " · Community" : ""}</span>
        </p>

        <Link to={`/blog/${story.id}`} className="blog-link" aria-label={`Read more: ${story.title}`}>
          Read More <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
