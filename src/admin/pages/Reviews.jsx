import { useState } from "react";
import { Star, Trash2 } from "lucide-react";
import { destinations } from "../../data/destinations";
import { formatDate } from "../../lib/text";
import { errorMessage } from "../../services/api";
import { useToast } from "../../toast";
import { adminApi } from "../adminApi";
import { useDebounced, useList } from "../hooks";
import { Badge, Card, ConfirmDialog, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Select, Skeleton } from "../ui";

const PAGE_SIZE = 15;
const Stars = ({ n }) => <span className="ad-stars" role="img" aria-label={`${n} out of 5`}>{"★".repeat(n)}<i>{"★".repeat(5 - n)}</i></span>;

export default function ReviewsPage() {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [rating, setRating] = useState("");
  const [destination, setDestination] = useState("");
  const [reported, setReported] = useState(false);
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const q = useDebounced(search);
  const { data, error, initial, refreshing, reload } = useList(
    () => adminApi.reviews({ search: q, rating, destination, reported, page, pageSize: PAGE_SIZE }),
    [q, rating, destination, reported, page]
  );
  const reset = (fn) => (v) => { fn(v); setPage(1); };

  async function remove() {
    setBusy(true);
    try {
      await adminApi.removeReview(target.id);
      toast.success("Review removed.");
      setTarget(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err, "Could not remove the review."));
    }
    setBusy(false);
  }

  return (
    <>
      <PageHeader title="Reviews" subtitle="Destination reviews written by travellers." />
      <Card>
        <div className="ad-toolbar">
          <SearchInput value={search} onChange={reset(setSearch)} placeholder="Search comment or author" />
          <Select label="Rating" value={rating} onChange={reset(setRating)} options={[["", "Any rating"], ...[5, 4, 3, 2, 1].map((n) => [String(n), `${n} star${n > 1 ? "s" : ""}`])]} />
          <Select label="Destination" value={destination} onChange={reset(setDestination)} options={[["", "All destinations"], ...destinations.map((d) => [d.slug, d.name])]} />
          <label className="ad-check"><input type="checkbox" checked={reported} onChange={(e) => reset(setReported)(e.target.checked)} /> Reported only</label>
        </div>
        {error && !data ? <ErrorState error={error} onRetry={reload} /> : initial ? <Skeleton /> : data.reviews.length === 0 ? (
          <EmptyState icon={Star} title={q || rating || destination || reported ? "No reviews match" : "No reviews yet"} text={q || rating || destination || reported ? "Try a different search or filter." : "Reviews appear here once travellers post them."} />
        ) : (
          <div className={`ad-table-wrap ${refreshing ? "is-refreshing" : ""}`}>
            <table className="ad-table">
              <thead><tr><th>Review</th><th>Destination</th><th>Author</th><th>Posted</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {data.reviews.map((r) => (
                  <tr key={r.id}>
                    <td data-label="Review"><Stars n={r.rating} />{r.openReports > 0 && <Badge value="open">{r.openReports} report{r.openReports === 1 ? "" : "s"}</Badge>}<p className="ad-excerpt">{r.comment || <em>No written comment</em>}</p></td>
                    <td data-label="Destination">{r.destinationName}</td>
                    <td data-label="Author">{r.author.name}<span className="ad-sub-line">{r.author.email}</span></td>
                    <td data-label="Posted">{formatDate(r.createdAt)}</td>
                    <td className="act"><button type="button" className="danger-btn small" onClick={() => setTarget(r)}><Trash2 size={14} aria-hidden="true" /> Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPage={setPage} />}
      </Card>
      <ConfirmDialog open={!!target} busy={busy} confirmLabel="Remove review" title="Remove this review?" onCancel={() => setTarget(null)} onConfirm={remove}>
        {target && <>The review by <strong>{target.author.name}</strong> will be permanently deleted. Open reports about it will be closed.</>}
      </ConfirmDialog>
    </>
  );
}
