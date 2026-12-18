import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, Mail, MailOpen } from "lucide-react";
import { errorMessage } from "../../services/api";
import { useToast } from "../../toast";
import { adminApi } from "../adminApi";
import { useDebounced, useList } from "../hooks";
import { Badge, Card, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Skeleton, Tabs } from "../ui";

const PAGE_SIZE = 12;
const when = (iso) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function MessagesPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const status = params.get("status") || "";
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);
  const [busy, setBusy] = useState(false);
  const q = useDebounced(search);
  const { data, error, initial, refreshing, reload } = useList(() => adminApi.messages({ status, search: q, page, pageSize: PAGE_SIZE }), [status, q, page]);
  const counts = data?.counts || {};
  const all = Object.values(counts).reduce((a, b) => a + b, 0);
  const current = data?.messages.find((m) => m.id === openId);

  async function mark(id, next, quiet) {
    setBusy(true);
    try {
      await adminApi.setMessageStatus(id, next);
      if (!quiet) toast.success(next === "resolved" ? "Marked as resolved." : "Marked as read.");
      reload();
    } catch (err) {
      toast.error(errorMessage(err, "Could not update the message."));
    }
    setBusy(false);
  }

  // Opening a new message marks it as read.
  function open(m) {
    setOpenId(m.id);
    if (m.status === "new") mark(m.id, "read", true);
  }

  return (
    <>
      <PageHeader title="Contact Messages" subtitle="Messages sent through the Contact page. Replies are sent from your own email app; Globe Roam does not send email itself." />
      <Card>
        <Tabs value={status} onChange={(s) => { setPage(1); setOpenId(null); setParams(s ? { status: s } : {}); }} tabs={[["", "All", all], ["new", "New", counts.new || 0], ["read", "Read", counts.read || 0], ["resolved", "Resolved", counts.resolved || 0]]} />
        <div className="ad-toolbar"><SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search name, email, subject or message" /></div>
        {error && !data ? <ErrorState error={error} onRetry={reload} /> : initial ? <Skeleton /> : data.messages.length === 0 ? (
          <EmptyState icon={Mail} title={status || q ? "No messages match" : "No messages yet"} text={status || q ? "Try a different filter." : "Messages from the Contact page will appear here."} />
        ) : (
          <div className={`ad-split ${refreshing ? "is-refreshing" : ""}`}>
            <ul className="ad-msg-list">
              {data.messages.map((m) => (
                <li key={m.id}>
                  <button type="button" className={`${m.id === openId ? "active" : ""} ${m.status === "new" ? "unread" : ""}`} onClick={() => open(m)}>
                    <span className="top"><strong>{m.name}</strong><time>{new Date(m.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</time></span>
                    <span className="subj">{m.subject}</span>
                    <span className="snip">{m.message}</span>
                    <Badge value={m.status} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="ad-msg-detail">
              {!current ? <EmptyState icon={MailOpen} title="Select a message" text="Choose a message on the left to read it." /> : (
                <>
                  <h2>{current.subject}</h2>
                  <p className="ad-muted"><strong>{current.name}</strong> · {current.email}<br />{when(current.createdAt)}</p>
                  <div className="ad-msg-body">{current.message}</div>
                  <div className="ad-actions">
                    <a className="secondary-btn small" href={`mailto:${current.email}?subject=${encodeURIComponent("Re: " + current.subject)}`}><Mail size={14} aria-hidden="true" /> Reply by email</a>
                    {current.status !== "read" && current.status !== "resolved" && <button type="button" className="secondary-btn small" disabled={busy} onClick={() => mark(current.id, "read")}>Mark as read</button>}
                    {current.status !== "resolved" ? <button type="button" className="primary-btn small" disabled={busy} onClick={() => mark(current.id, "resolved")}><Check size={14} aria-hidden="true" /> Mark resolved</button> : <button type="button" className="secondary-btn small" disabled={busy} onClick={() => mark(current.id, "read")}>Reopen</button>}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
        {data && <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPage={setPage} />}
      </Card>
    </>
  );
}
