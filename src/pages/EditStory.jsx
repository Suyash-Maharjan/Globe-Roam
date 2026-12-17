import { useParams } from "react-router-dom";
import { useAuth } from "../auth";
import { useAsync } from "../hooks/useAsync";
import { getStory } from "../services/stories";
import NotFound from "./NotFound";
import WriteStory from "./WriteStory";

// Loads a story and only lets its author edit it.
export default function EditStory() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data, loading } = useAsync(() => getStory(id), `edit-${id}`);

  if (loading) return <main className="article-page"><p className="destination-empty">Loading…</p></main>;
  if (!data || data.authorEmail !== user.email) return <NotFound />;
  return <WriteStory key={data.id} existing={data} />;
}
