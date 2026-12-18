import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Pencil, Star, Trash2 } from "lucide-react";
import Avatar from "./Avatar";
import ReportButton from "./ReportButton";
import { useAuth } from "../auth";
import { useAsync } from "../hooks/useAsync";
import { useToast } from "../toast";
import { errorMessage } from "../services/api";
import { COMMENT_MAX, createReview, deleteReview, listReviews, updateReview } from "../services/reviews";
import { formatDate } from "../lib/text";

function Stars({ value, size = 16 }) {
  return (
    <span className="stars" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} fill={n <= Math.round(value) ? "currentColor" : "none"} aria-hidden="true" />
      ))}
    </span>
  );
}

function RatingPicker({ value, onChange }) {
  return (
    <div className="rating-picker" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          className={n <= value ? "on" : ""}
          onClick={() => onChange(n)}
        >
          <Star size={26} fill={n <= value ? "currentColor" : "none"} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

function ReviewForm({ initial, onSubmit, onCancel, busy, error, submitLabel }) {
  const [rating, setRating] = useState(initial?.rating || 0);
  const [comment, setComment] = useState(initial?.comment || "");
  const [ratingError, setRatingError] = useState("");

  function submit(e) {
    e.preventDefault();
    if (!rating) {
      setRatingError("Choose a rating from 1 to 5.");
      return;
    }
    setRatingError("");
    onSubmit({ rating, comment: comment.trim() });
  }

  return (
    <form className="review-form" onSubmit={submit} noValidate>
      <RatingPicker value={rating} onChange={(n) => { setRating(n); setRatingError(""); }} />
      {ratingError && <p className="field-error" role="alert">{ratingError}</p>}
      <div className="field">
        <label htmlFor="review-comment">Your review <small>(optional)</small></label>
        <textarea id="review-comment" rows={4} value={comment} maxLength={COMMENT_MAX + 50} onChange={(e) => setComment(e.target.value)} aria-describedby="review-hint" />
        <p className="field-hint" id="review-hint">{comment.length}/{COMMENT_MAX}. Share what helped you, what surprised you, when you went.</p>
        {comment.length > COMMENT_MAX && <p className="field-error" role="alert">Review must be at most {COMMENT_MAX} characters.</p>}
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="profile-edit-actions">
        {onCancel && <button type="button" className="secondary-btn" onClick={onCancel}>Cancel</button>}
        <button type="submit" className="primary-btn" disabled={busy || comment.length > COMMENT_MAX}>{busy ? "Saving…" : submitLabel}</button>
      </div>
    </form>
  );
}

// Reviews for one destination. All text is rendered as React text (never HTML).
export default function ReviewsSection({ destination }) {
  const { user } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const { data, error: loadError, loading, reload } = useAsync(() => listReviews(destination.slug), `reviews-${destination.slug}`);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  const reviews = data?.reviews || [];
  const summary = data?.summary;
  const mine = user ? reviews.find((r) => r.authorId === user.id) : null;
  const others = reviews.filter((r) => r.id !== mine?.id);

  async function save(values) {
    setBusy(true);
    setFormError("");
    try {
      if (mine) await updateReview(mine.id, values);
      else await createReview(destination.slug, values);
      toast.success(mine ? "Review updated." : "Thanks! Your review is posted.");
      setEditing(false);
      reload();
    } catch (err) {
      setFormError(err.fields ? Object.values(err.fields)[0] : errorMessage(err, "Could not save your review."));
      if (err.code === "REVIEW_EXISTS") reload();
    }
    setBusy(false);
  }

  async function remove() {
    setBusy(true);
    try {
      await deleteReview(mine.id);
      toast.success("Review deleted.");
      setConfirmDelete(false);
      reload();
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete your review."));
    }
    setBusy(false);
  }

  return (
    <section className="detail-section reviews" id="reviews" aria-labelledby="reviews-title">
      <div className="section-head">
        <p className="eyebrow">TRAVELLER REVIEWS</p>
        <h2 id="reviews-title">What people say about <span>{destination.name}</span></h2>
        {summary && summary.count > 0 && (
          <p className="reviews-summary">
            <Stars value={summary.average} /> <strong>{summary.average.toFixed(1)}</strong> from {summary.count} review{summary.count === 1 ? "" : "s"}
          </p>
        )}
      </div>

      {loading ? (
        <p className="destination-empty">Loading reviews…</p>
      ) : loadError ? (
        <div className="community-empty">
          <p>{errorMessage(loadError, "Could not load reviews.")}</p>
          <button type="button" className="secondary-btn" onClick={reload}>Try again</button>
        </div>
      ) : (
        <>
          <div className="review-write">
            {!user ? (
              <p>
                <Link to="/login" state={{ from: location.pathname, reason: "review" }} className="destination-link">Log in</Link> to write a review.
              </p>
            ) : mine && !editing ? (
              <article className="review mine">
                <header>
                  <Avatar name={mine.authorName} avatar={mine.authorAvatar} size={38} />
                  <div><strong>Your review</strong><span>{formatDate(mine.updatedAt)}{mine.updatedAt !== mine.createdAt ? " (edited)" : ""}</span></div>
                  <Stars value={mine.rating} />
                </header>
                {mine.comment && <p>{mine.comment}</p>}
                {confirmDelete ? (
                  <div className="story-row-confirm" role="alertdialog" aria-label="Confirm deleting your review">
                    <span>Delete your review?</span>
                    <button type="button" className="secondary-btn small" onClick={() => setConfirmDelete(false)}>Cancel</button>
                    <button type="button" className="danger-btn small" disabled={busy} onClick={remove}>Delete</button>
                  </div>
                ) : (
                  <div className="story-row-actions">
                    <button type="button" onClick={() => { setEditing(true); setFormError(""); }}><Pencil size={15} aria-hidden="true" /> Edit</button>
                    <button type="button" className="story-delete" onClick={() => setConfirmDelete(true)}><Trash2 size={15} aria-hidden="true" /> Delete</button>
                  </div>
                )}
              </article>
            ) : (
              <ReviewForm
                key={mine?.id || "new"}
                initial={mine}
                busy={busy}
                error={formError}
                submitLabel={mine ? "Save changes" : "Post review"}
                onSubmit={save}
                onCancel={mine ? () => setEditing(false) : null}
              />
            )}
          </div>

          {others.length === 0 && !mine ? (
            <p className="destination-empty">No reviews yet. Be the first to share your experience.</p>
          ) : (
            <ul className="review-list">
              {others.map((r) => (
                <li key={r.id}>
                  <article className="review">
                    <header>
                      <Avatar name={r.authorName} avatar={r.authorAvatar} size={38} />
                      <div><strong>{r.authorName}</strong><span>{formatDate(r.createdAt)}{r.updatedAt !== r.createdAt ? " (edited)" : ""}</span></div>
                      <Stars value={r.rating} />
                    </header>
                    {r.comment && <p>{r.comment}</p>}
                    <div className="review-foot"><ReportButton contentType="review" contentId={r.id} /></div>
                  </article>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
