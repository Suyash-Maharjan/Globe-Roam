import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Info } from "lucide-react";
import { articleById } from "../data/articles";
import { getDestination } from "../data/destinations";
import ArticleBody from "../components/ArticleBody";
import NotFound from "./NotFound";
import { useWikiImages } from "../hooks/useWikiImages";
import { useAsync } from "../hooks/useAsync";
import { getStory } from "../services/stories";

export default function BlogPost() {
  const { id } = useParams();
  const editorial = articleById[id];
  const { data: userStory, loading } = useAsync(
    () => (editorial ? Promise.resolve(null) : getStory(id)),
    `story-${id}`
  );
  const story = editorial || userStory;
  const dest = story ? getDestination(story.destination) : null;
  const images = useWikiImages(
    dest
      ? [{ id: "cover", title: dest.wiki, query: `${dest.name} Nepal`, image: dest.image }]
      : [{ id: "cover", title: "Nepal", query: "Nepal Himalaya" }]
  );

  if (!editorial && loading) {
    return <main className="article-page"><p className="destination-empty">Loading…</p></main>;
  }
  if (!story) return <NotFound />;

  return (
    <main className="article-page">
      <Link to="/blog" className="back-link back-link-dark">
        <ArrowLeft size={15} aria-hidden="true" /> All stories
      </Link>
      <ArticleBody story={story} image={images.cover} />
      {!editorial && (
        <p className="notice">
          <Info size={16} aria-hidden="true" /> This is a community story. It is stored only in the
          browser it was written in.
        </p>
      )}
      <div className="article-footer">
        <Link to="/blog" className="secondary-btn">Back to all stories</Link>
        {dest && (
          <Link to={`/destinations/${dest.slug}`} className="primary-btn">
            Explore {dest.name}
          </Link>
        )}
      </div>
    </main>
  );
}
