import { useState } from "react";
import { ScrollText } from "lucide-react";
import Avatar from "../../components/Avatar";
import { useAuth } from "../../auth";
import { errorMessage } from "../../services/api";
import { useToast } from "../../toast";
import { adminApi } from "../adminApi";
import { useList } from "../hooks";
import { Card, EmptyState, ErrorState, PageHeader, Pagination, Skeleton } from "../ui";

const ACTION_LABELS = {
  "user.activate": "Reactivated an account", "user.deactivate": "Deactivated an account",
  "story.published": "Approved a story", "story.rejected": "Rejected a story", "story.draft": "Returned a story to draft", "story.pending": "Set a story to pending",
  "story.remove": "Removed a story", "story.remove_from_report": "Removed a reported story",
  "review.remove": "Removed a review", "review.remove_from_report": "Removed a reported review",
  "destination.create": "Created a destination", "destination.update": "Edited a destination", "destination.activate": "Showed a destination", "destination.deactivate": "Hid a destination",
  "report.reviewing": "Marked a report under review", "report.resolved": "Resolved a report", "report.dismissed": "Dismissed a report", "report.open": "Reopened a report",
  "contact.read": "Marked a message read", "contact.resolved": "Resolved a message", "contact.new": "Marked a message new",
  "settings.update": "Changed settings",
};
const PAGE_SIZE = 15;
const when = (iso) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function SettingsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const settings = useList(() => adminApi.settings(), []);
  const audit = useList(() => adminApi.auditLog({ page, pageSize: PAGE_SIZE }), [page]);
  const on = settings.data?.settings.requireStoryApproval;

  async function toggle() {
    setBusy(true);
    try {
      await adminApi.updateSettings({ requireStoryApproval: !on });
      toast.success(!on ? "New stories will now wait for approval." : "New stories will now publish immediately.");
      settings.reload();
      audit.reload();
    } catch (err) {
      toast.error(errorMessage(err, "Could not save the setting."));
    }
    setBusy(false);
  }

  return (
    <>
      <PageHeader title="Settings" subtitle="Moderation policy, your admin account and the activity log." />
      <div className="ad-grid">
        <Card title="Story moderation">
          {settings.error && !settings.data ? <ErrorState error={settings.error} onRetry={settings.reload} /> : settings.initial ? <Skeleton rows={3} /> : (
            <>
              <label className="ad-switch">
                <input type="checkbox" role="switch" checked={!!on} disabled={busy} onChange={toggle} />
                <span><strong>Require approval for new stories</strong><small>{on ? "Stories from members wait in the Pending queue until an administrator approves them." : "Stories from members are published immediately. You can still reject or remove them afterwards."}</small></span>
              </label>
              <p className="ad-muted">Stories written by administrators always publish directly. When approval is on, a member's edit to a published story sends it back to the queue.</p>
            </>
          )}
        </Card>
        <Card title="Your admin account">
          <div className="ad-user-head"><Avatar name={user.name} avatar={user.avatar} size={54} /><div><h3>{user.name}</h3><p>{user.email}</p></div></div>
          <p className="ad-muted">Administrator access cannot be requested from the website. To make another registered account an administrator, run this on the server:</p>
          <pre className="ad-code">npm run user:admin -- their@email.com</pre>
        </Card>
      </div>
      <Card title="Activity log">
        {audit.error && !audit.data ? <ErrorState error={audit.error} onRetry={audit.reload} /> : audit.initial ? <Skeleton /> : audit.data.entries.length === 0 ? (
          <EmptyState icon={ScrollText} title="No activity yet" text="Administrative actions will be recorded here." />
        ) : (
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead><tr><th>When</th><th>Administrator</th><th>Action</th><th>Target</th></tr></thead>
              <tbody>
                {audit.data.entries.map((e) => (
                  <tr key={e.id}>
                    <td data-label="When">{when(e.createdAt)}</td>
                    <td data-label="Administrator">{e.adminName || "–"}</td>
                    <td data-label="Action">{ACTION_LABELS[e.action] || e.action}</td>
                    <td data-label="Target"><code>{e.targetType}: {String(e.targetId).slice(0, 40)}</code></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {audit.data && <Pagination page={page} pageSize={PAGE_SIZE} total={audit.data.total} onPage={setPage} />}
      </Card>
    </>
  );
}
