import { useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Pencil, PenLine, Trash2 } from "lucide-react";
import { formatDate } from "../../lib/text";
import { destinationName } from "../../lib/names";
import { deleteStory } from "../../services/stories";
import { useToast } from "../../toast";
import { errorMessage } from "../../services/api";
import LegacyImport from "./LegacyImport";

// The logged-in user's own stories only. `stories` comes from listStoriesByAuthor().
export default function MyStoriesPanel({ stories, loading, onChanged }) {
  const toast = useToast();
  const [confirmId, setConfirmId] = useState(null);
  const [error, setError] = useState("");

  async function remove(story) {
    setError("");
    try {
      await deleteStory(story.id);
      setConfirmId(null);
      toast.success("Story deleted.");
      onChanged();
    } catch (err) {
      setError(errorMessage(err, "We could not delete that story."));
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
                  {destinationName(s.destination)} · {s.category} · {s.status === "published" ? "Published" : "Submitted"} {formatDate(s.createdAt)}
                  {s.status !== "published" && <span className={`story-status status-${s.status}`}>{{ rejected: "Not approved", pending: "Awaiting review", draft: "Draft" }[s.status]}</span>}
                  {s.status === "rejected" && s.moderationNote && <span className="story-note">Moderator note: {s.moderationNote}</span>}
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

      <LegacyImport onImported={onChanged} />
    </div>
  );
}
