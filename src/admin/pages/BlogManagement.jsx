import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, ExternalLink, FileText, RotateCcw, Trash2, X } from "lucide-react";
import SmartImage from "../../components/SmartImage";
import { destinations } from "../../data/destinations";
import { destinationName } from "../../lib/names";
import { formatDate, safeImageUrl, toBlocks } from "../../lib/text";
import { errorMessage } from "../../services/api";
import { useToast } from "../../toast";
import { adminApi } from "../adminApi";
import { useDebounced, useList } from "../hooks";
import { Badge, Card, ConfirmDialog, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Select, Skeleton, Tabs } from "../ui";

const PAGE_SIZE = 12;

// Full article + moderation actions. Text is rendered through React text nodes only.
function StoryReview({ slug, onClose, onChanged }) {
  const toast = useToast();
  const { data, error, initial, reload } = useList(() => adminApi.story(slug), [slug]);
  const [dialog, setDialog] = useState(null); // "reject" | "remove"
  const [busy, setBusy] = useState(false);
  const s = data?.story;

  async function setStatus(status, note = "") {
    setBusy(true);
    try {
      await adminApi.setStoryStatus(slug, status, note);
      toast.success({ published: "Story approved and published.", rejected: "Story rejected.", draft: "Story returned to draft." }[status] || "Status updated.");
      setDialog(null);
      reload();
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err, "Could not update the story."));
    }
    setBusy(false);
  }
  async function remove() {
    setBusy(true);
    try {
      await adminApi.removeStory(slug);
      toast.success("Story removed.");
      onChanged();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err, "Could not remove the story."));
      setBusy(false);
      setDialog(null);
    }
  }

  return (
    <div className="ad-drawer" role="dialog" aria-label="Story review">
      <div className="ad-drawer-panel wide">
        <header><h2>Review story</h2><button type="button" className="ad-icon-btn" onClick={onClose} aria-label="Close">✕</button></header>
        {error && !s ? <ErrorState error={error} onRetry={reload} /> : initial || !s ? <Skeleton rows={8} /> : (
          <>
            <div className="ad-story-cover">
              <SmartImage src={safeImageUrl(s.coverImage) || undefined} alt={`Cover image for ${s.title}`} />
            </div>
            <div className="ad-badges"><Badge value={s.status} />{s.status === "published" && <Link className="ad-link" to={`/blog/${s.slug}`} target="_blank" rel="noopener"><ExternalLink size={14} aria-hidden="true" /> View on site</Link>}</div>
            <h3 className="ad-story-title">{s.title}</h3>
            <p className="ad-muted">{s.summary}</p>
            <dl className="ad-facts">
              <div><dt>Author</dt><dd>{s.authorName}<small>{s.authorEmail}</small></dd></div>
              <div><dt>Destination</dt><dd>{destinationName(s.destination)}</dd></div>
              <div><dt>Category</dt><dd>{s.category}</dd></div>
              <div><dt>Submitted</dt><dd>{formatDate(s.createdAt)}</dd></div>
              <div><dt>Last updated</dt><dd>{formatDate(s.updatedAt)}</dd></div>
            </dl>
            {s.moderationNote && <p className="ad-note"><strong>Moderator note:</strong> {s.moderationNote}</p>}
            <div className="ad-actions">
              {s.status !== "published" && <button type="button" className="primary-btn" disabled={busy} onClick={() => setStatus("published")}><Check size={16} aria-hidden="true" /> Approve</button>}
              {s.status !== "rejected" && <button type="button" className="secondary-btn" disabled={busy} onClick={() => setDialog("reject")}><X size={16} aria-hidden="true" /> {s.status === "published" ? "Unpublish & reject" : "Reject"}</button>}
              {s.status === "rejected" && <button type="button" className="secondary-btn" disabled={busy} onClick={() => setStatus("draft")}><RotateCcw size={16} aria-hidden="true" /> Return to draft</button>}
              <button type="button" className="danger-btn" disabled={busy} onClick={() => setDialog("remove")}><Trash2 size={16} aria-hidden="true" /> Remove</button>
            </div>
            <article className="ad-article" aria-label="Article text">
              {toBlocks(s.content).map((b, i) => (b.type === "heading" ? <h4 key={i}>{b.text}</h4> : <p key={i}>{b.text}</p>))}
            </article>
            <ConfirmDialog open={dialog === "reject"} busy={busy} confirmLabel="Reject story" noteLabel="Reason for the author (optional)" title="Reject this story?" onCancel={() => setDialog(null)} onConfirm={(note) => setStatus("rejected", note)}>
              It will not be public. The author will see your note and can be asked to revise it if you return it to draft.
            </ConfirmDialog>
            <ConfirmDialog open={dialog === "remove"} busy={busy} confirmLabel="Remove permanently" title="Remove this story?" onCancel={() => setDialog(null)} onConfirm={remove}>
              This permanently deletes the story and cannot be undone. Open reports about it will be closed.
            </ConfirmDialog>
          </>
        )}
      </div>
    </div>
  );
}

export default function BlogManagement() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") || "";
  const open = params.get("open");
  const [search, setSearch] = useState("");
  const [destination, setDestination] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const { data, error, initial, refreshing, reload } = useList(
    () => adminApi.stories({ search: q, destination, status, page, pageSize: PAGE_SIZE }),
    [q, destination, status, page]
  );
  const counts = data?.counts || {};
  const all = Object.values(counts).reduce((a, b) => a + b, 0);
  const setStatus = (s) => { setPage(1); setParams(s ? { status: s } : {}); };

  return (
    <>
      <PageHeader title="Blog Management" subtitle="Review community submissions and moderate published stories." />
      <Card>
        <Tabs value={status} onChange={setStatus} tabs={[["", "All", all], ["pending", "Pending", counts.pending || 0], ["published", "Published", counts.published || 0], ["rejected", "Rejected", counts.rejected || 0], ["draft", "Drafts", counts.draft || 0]]} />
        <div className="ad-toolbar">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search title or author" />
          <Select label="Destination" value={destination} onChange={(v) => { setDestination(v); setPage(1); }} options={[["", "All destinations"], ["nepal", "Across Nepal"], ...destinations.map((d) => [d.slug, d.name])]} />
        </div>
        {error && !data ? <ErrorState error={error} onRetry={reload} /> : initial ? <Skeleton /> : data.stories.length === 0 ? (
          <EmptyState icon={FileText} title={q || destination || status ? "No stories match" : "No stories yet"} text={q || destination || status ? "Try a different search or filter." : "Community stories will appear here when travellers submit them."} />
        ) : (
          <div className={`ad-table-wrap ${refreshing ? "is-refreshing" : ""}`}>
            <table className="ad-table">
              <thead><tr><th>Story</th><th>Author</th><th>Destination</th><th>Status</th><th>Submitted</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {data.stories.map((s) => (
                  <tr key={s.slug}>
                    <td data-label="Story"><strong>{s.title}</strong><span className="ad-sub-line">{s.category}{s.openReports > 0 && <b className="ad-flagged"> · {s.openReports} open report{s.openReports === 1 ? "" : "s"}</b>}</span></td>
                    <td data-label="Author">{s.author.name}<span className="ad-sub-line">{s.author.email}</span></td>
                    <td data-label="Destination">{destinationName(s.destination)}</td>
                    <td data-label="Status"><Badge value={s.status} /></td>
                    <td data-label="Submitted">{formatDate(s.createdAt)}</td>
                    <td className="act"><button type="button" className="secondary-btn small" onClick={() => setParams((p) => { const n = new URLSearchParams(p); n.set("open", s.slug); return n; })}>Review</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPage={setPage} />}
      </Card>
      {open && <StoryReview slug={open} onChanged={reload} onClose={() => setParams((p) => { const n = new URLSearchParams(p); n.delete("open"); return n; })} />}
    </>
  );
}
