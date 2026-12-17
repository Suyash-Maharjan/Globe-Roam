import { useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Pencil, PenLine, Trash2 } from "lucide-react";
import { formatDate } from "../../lib/text";
import { destinationName } from "../../lib/names";
import { deleteStory } from "../../services/stories";
import { useAuth } from "../../auth";

// The logged-in user's own stories only. `stories` comes from listStoriesByAuthor().
export default function MyStoriesPanel({ stories, loading, onChanged }) {
  const { user } = useAuth();
  const [confirmId, setConfirmId] = useState(null);
  const [error, setError] = useState("");

  async function remove(story) {
    setError("");
    try {
      await deleteStory(story.id, user.email);
      setConfirmId(null);
      onChanged();
    } catch {
      setError("We could not delete that story. Your browser's storage may be blocked.");
    }
  }

  return (
    <div className="profile-panel">
      <div className="profile-panel-head">
        <h2>My <span>Stories</span></h2>
        <Link to="/blog/write" className="primary-btn">
          <PenLine size={16} aria-hidden="true" /> Add a story
        </Link>
      </div>

      {error && <p className="field-error" role="alert">{error}</p>}

      {loading ? (
        <p className="destination-empty">Loading…</p>
      ) : stories.length === 0 ? (
        <div className="community-empty">
          <p>You have not published any stories yet.</p>
          <Link to="/blog/write" className="destination-link">Share your first story</Link>
        </div>
      ) : (
        <ul className="story-rows">
          {stories.map((s) => (
            <li key={s.id} className="story-row">
              <div className="story-row-main">
                <Link to={`/blog/${s.id}`} className="story-row-title">{s.title}</Link>
                <p className="story-row-meta">
                  {destinationName(s.destination)} · {s.category} · Published {formatDate(s.createdAt)}
                </p>
              </div>

              {confirmId === s.id ? (
                <div className="story-row-confirm" role="alertdialog" aria-label={`Confirm deleting ${s.title}`}>
                  <span>Delete this story? This cannot be undone.</span>
                  <button type="button" className="secondary-btn small" onClick={() => setConfirmId(null)}>Cancel</button>
                  <button type="button" className="danger-btn small" onClick={() => remove(s)}>Delete</button>
                </div>
              ) : (
                <div className="story-row-actions">
                  <Link to={`/blog/${s.id}`} aria-label={`Open ${s.title}`}><ExternalLink size={15} aria-hidden="true" /> Open</Link>
                  <Link to={`/blog/edit/${s.id}`} aria-label={`Edit ${s.title}`}><Pencil size={15} aria-hidden="true" /> Edit</Link>
                  <button type="button" className="story-delete" onClick={() => setConfirmId(s.id)} aria-label={`Delete ${s.title}`}>
                    <Trash2 size={15} aria-hidden="true" /> Delete
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
