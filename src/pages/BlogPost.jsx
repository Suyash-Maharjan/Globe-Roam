import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Info } from "lucide-react";
import ReportButton from "../components/ReportButton";
import { useAuth } from "../auth";
import { articleById } from "../data/articles";
import { getDestination } from "../data/destinations";
import ArticleBody from "../components/ArticleBody";
import NotFound from "./NotFound";
import { useWikiImages } from "../hooks/useWikiImages";
import { useAsync } from "../hooks/useAsync";
import { getStory } from "../services/stories";
import { errorMessage } from "../services/api";

export default function BlogPost() {
  const { id } = useParams();
  const { user } = useAuth();
  const editorial = articleById[id];
  const { data: userStory, error, loading, reload } = useAsync(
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
  if (!editorial && error) {
    return (
      <main className="article-page">
        <div className="community-empty">
          <p>{errorMessage(error, "Could not load this story.")}</p>
          <button type="button" className="secondary-btn" onClick={reload}>Try again</button>
        </div>
      </main>
    );
  }
  if (!story) return <NotFound />;

  return (
    <main className="article-page">
      <Link to="/blog" className="back-link back-link-dark">
        <ArrowLeft size={15} aria-hidden="true" /> All stories
      </Link>
      {!editorial && story.status && story.status !== "published" && (
        <p className="notice" role="status">
          <Info size={16} aria-hidden="true" />{" "}
          {story.status === "pending" && "Only you can see this story. It is waiting for review by the Globe Roam team."}
          {story.status === "draft" && "Only you can see this draft story."}
          {story.status === "rejected" && `This story was not approved and is not public.${story.moderationNote ? ` Moderator's note: ${story.moderationNote}` : ""}`}
        </p>
      )}
      <ArticleBody story={story} image={images.cover} />
      <div className="article-footer">
        <Link to="/blog" className="secondary-btn">Back to all stories</Link>
        {!editorial && story.status === "published" && story.authorId !== user?.id && (
          <ReportButton contentType="story" contentId={story.slug} label="Report this story" />
        )}
        {dest && (
          <Link to={`/destinations/${dest.slug}`} className="primary-btn">
            Explore {dest.name}
          </Link>
        )}
      </div>
    </main>
  );
}
