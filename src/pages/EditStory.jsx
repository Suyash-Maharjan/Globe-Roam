import { useParams } from "react-router-dom";
import { useAuth } from "../auth";
import { useAsync } from "../hooks/useAsync";
import { getStory } from "../services/stories";
import { errorMessage } from "../services/api";
import NotFound from "./NotFound";
import WriteStory from "./WriteStory";

// Loads a story and only lets its author edit it.
export default function EditStory() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data, error, loading, reload } = useAsync(() => getStory(id), `edit-${id}`);

  if (loading) return <main className="article-page"><p className="destination-empty">Loading…</p></main>;
  if (error) {
    return (
      <main className="article-page">
        <div className="community-empty">
          <p>{errorMessage(error, "Could not load this story.")}</p>
          <button type="button" className="secondary-btn" onClick={reload}>Try again</button>
        </div>
      </main>
    );
  }
  if (!data || data.authorId !== user.id) return <NotFound />;
  return <WriteStory key={data.id} existing={data} />;
}
