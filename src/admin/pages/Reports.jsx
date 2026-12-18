import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, Eye, Flag, Trash2, X } from "lucide-react";
import { destinationName } from "../../lib/names";
import { formatDate } from "../../lib/text";
import { errorMessage } from "../../services/api";
import { REPORT_REASONS } from "../../services/reports";
import { useToast } from "../../toast";
import { adminApi } from "../adminApi";
import { useDebounced, useList } from "../hooks";
import { Badge, Card, ConfirmDialog, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Select, Skeleton, Tabs } from "../ui";

const PAGE_SIZE = 10;
const reasonLabel = (id) => REPORT_REASONS.find((r) => r.id === id)?.label || id;

export default function ReportsPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const status = params.get("status") || "";
  const [type, setType] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(null); // { kind: "resolved" | "dismissed" | "remove", report }
  const [busy, setBusy] = useState(false);
  const q = useDebounced(search);
  const { data, error, initial, refreshing, reload } = useList(
    () => adminApi.reports({ status, type, search: q, page, pageSize: PAGE_SIZE }),
    [status, type, q, page]
  );
  const counts = data?.counts || {};
  const all = Object.values(counts).reduce((a, b) => a + b, 0);

  async function run(fn, success) {
    setBusy(true);
    try {
      await fn();
      toast.success(success);
      setDialog(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err, "Could not update the report."));
    }
    setBusy(false);
  }

  const dlg = dialog?.report;
  return (
    <>
      <PageHeader title="Reports" subtitle="Content that members have flagged for review." />
      <Card>
        <Tabs value={status} onChange={(s) => { setPage(1); setParams(s ? { status: s } : {}); }} tabs={[["", "All", all], ["open", "Open", counts.open || 0], ["reviewing", "Under review", counts.reviewing || 0], ["resolved", "Resolved", counts.resolved || 0], ["dismissed", "Dismissed", counts.dismissed || 0]]} />
        <div className="ad-toolbar">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search content or reporter" />
          <Select label="Content type" value={type} onChange={(v) => { setType(v); setPage(1); }} options={[["", "Stories and reviews"], ["story", "Stories"], ["review", "Reviews"]]} />
        </div>
        {error && !data ? <ErrorState error={error} onRetry={reload} /> : initial ? <Skeleton /> : data.reports.length === 0 ? (
          <EmptyState icon={Flag} title={status || type || q ? "No reports match" : "No reports"} text={status || type || q ? "Try a different filter." : "When members report content it will be listed here."} />
        ) : (
          <ul className={`ad-reports ${refreshing ? "is-refreshing" : ""}`}>
            {data.reports.map((r) => (
              <li key={r.id} className="ad-report">
                <div className="ad-report-top">
                  <Badge value={r.status} /><Badge value="user">{r.contentType === "story" ? "Story" : "Review"}</Badge>
                  <strong>{reasonLabel(r.reason)}</strong>
                  {r.reportCount > 1 && <span className="ad-flagged">{r.reportCount} reports on this content</span>}
                  <time>{formatDate(r.createdAt)}</time>
                </div>
                <div className="ad-report-content">
                  {r.contentType === "story" ? (
                    <p><strong>{r.contentExists ? r.content.title : r.excerpt}</strong>{r.contentExists && <span className="ad-sub-line">by {r.content.author} · currently {r.content.status}</span>}</p>
                  ) : (
                    <p>{r.contentExists ? <><span className="ad-stars">{"★".repeat(r.content.rating)}</span> {r.content.comment || <em>No written comment</em>}<span className="ad-sub-line">by {r.content.author} · {destinationName(r.content.destination)}</span></> : <>{r.excerpt}</>}</p>
                  )}
                  {!r.contentExists && <p className="ad-muted">This content has already been removed.</p>}
                </div>
                <p className="ad-muted">Reported by <strong>{r.reporter.name}</strong>{r.description ? <>: “{r.description}”</> : null}</p>
                {r.resolutionNote && <p className="ad-note">{r.handledBy ? `${r.handledBy}: ` : ""}{r.resolutionNote}</p>}
                <div className="ad-actions">
                  {r.contentExists && r.contentType === "story" && <Link className="secondary-btn small" to={`/blog/${r.content.slug}`} target="_blank" rel="noopener"><Eye size={14} aria-hidden="true" /> View</Link>}
                  {(r.status === "open") && <button type="button" className="secondary-btn small" disabled={busy} onClick={() => run(() => adminApi.setReportStatus(r.id, "reviewing"), "Marked as under review.")}>Mark under review</button>}
                  {(r.status === "open" || r.status === "reviewing") && (
                    <>
                      <button type="button" className="primary-btn small" onClick={() => setDialog({ kind: "resolved", report: r })}><Check size={14} aria-hidden="true" /> Resolve</button>
                      <button type="button" className="secondary-btn small" onClick={() => setDialog({ kind: "dismissed", report: r })}><X size={14} aria-hidden="true" /> Dismiss</button>
                    </>
                  )}
                  {r.contentExists && <button type="button" className="danger-btn small" onClick={() => setDialog({ kind: "remove", report: r })}><Trash2 size={14} aria-hidden="true" /> Remove content</button>}
                </div>
              </li>
            ))}
          </ul>
        )}
        {data && <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPage={setPage} />}
      </Card>

      <ConfirmDialog open={dialog?.kind === "resolved"} busy={busy} tone="primary" confirmLabel="Resolve report" noteLabel="Resolution note (optional)" title="Resolve this report?" onCancel={() => setDialog(null)} onConfirm={(note) => run(() => adminApi.setReportStatus(dlg.id, "resolved", note), "Report resolved.")}>
        Mark the report as handled.
      </ConfirmDialog>
      <ConfirmDialog open={dialog?.kind === "dismissed"} busy={busy} tone="primary" confirmLabel="Dismiss report" noteLabel="Reason (optional)" title="Dismiss this report?" onCancel={() => setDialog(null)} onConfirm={(note) => run(() => adminApi.setReportStatus(dlg.id, "dismissed", note), "Report dismissed.")}>
        The content stays up; the report is closed as not valid.
      </ConfirmDialog>
      <ConfirmDialog open={dialog?.kind === "remove"} busy={busy} confirmLabel="Remove content" title="Remove the reported content?" onCancel={() => setDialog(null)} onConfirm={() => run(() => adminApi.removeReported(dlg.id), "Content removed and reports closed.")}>
        The {dlg?.contentType} will be permanently deleted and every open report about it resolved. This cannot be undone.
      </ConfirmDialog>
    </>
  );
}
