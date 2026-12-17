import { CalendarDays, Clock, MapPin, User } from "lucide-react";
import { Link } from "react-router-dom";
import SmartImage from "./SmartImage";
import { formatDate, readMinutes, safeImageUrl, toBlocks } from "../lib/text";
import { ACROSS_NEPAL, destinationName } from "../lib/names";

// Renders an article. All text is output through React text nodes, so any HTML or
// script typed by a user is shown literally and never executed.
export default function ArticleBody({ story, image, preview = false }) {
  const date = story.date || story.createdAt || new Date().toISOString();
  const author = story.author || story.authorName;
  const cover = safeImageUrl(story.coverImage) || image;
  const blocks = toBlocks(story.content);

  return (
    <article className="article">
      <header className="article-header">
        <p className="eyebrow">{story.category.toUpperCase()}</p>
        <h1>{story.title}</h1>
        <p className="article-summary">{story.summary}</p>
        <p className="article-meta">
          <span><User size={14} aria-hidden="true" /> {author}</span>
          <span><CalendarDays size={14} aria-hidden="true" /> {formatDate(date)}</span>
          <span><Clock size={14} aria-hidden="true" /> {readMinutes(story.content)} min read</span>
          <span>
            <MapPin size={14} aria-hidden="true" />{" "}
            {story.destination === ACROSS_NEPAL || preview ? (
              destinationName(story.destination)
            ) : (
              <Link to={`/destinations/${story.destination}`}>{destinationName(story.destination)}</Link>
            )}
          </span>
        </p>
      </header>

      <div className="article-cover">
        <SmartImage
          src={cover}
          alt={`Cover image for ${story.title}`}
          referrerPolicy="no-referrer"
        />
      </div>

      <div className="article-content">
        {blocks.map((b, i) =>
          b.type === "heading" ? <h2 key={i}>{b.text}</h2> : <p key={i}>{b.text}</p>
        )}
      </div>
    </article>
  );
}
