import { useState } from "react";
import { Ban, CheckCircle2, UserRound } from "lucide-react";
import Avatar from "../../components/Avatar";
import { useAuth } from "../../auth";
import { useToast } from "../../toast";
import { errorMessage } from "../../services/api";
import { formatDate } from "../../lib/text";
import { adminApi } from "../adminApi";
import { useDebounced, useList } from "../hooks";
import { Badge, Card, ConfirmDialog, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Select, Skeleton } from "../ui";

const PAGE_SIZE = 15;

function UserDetail({ id, onClose, onChanged }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const { data, error, initial, reload } = useList(() => adminApi.user(id), [id]);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const u = data?.user;

  async function toggle() {
    setBusy(true);
    try {
      await adminApi.setUserActive(id, !u.isActive);
      toast.success(u.isActive ? `${u.name} was deactivated.` : `${u.name} was reactivated.`);
      setConfirm(false);
      reload();
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err, "Could not update the account."));
      setConfirm(false);
    }
    setBusy(false);
  }

  return (
    <div className="ad-drawer" role="dialog" aria-label="User details">
      <div className="ad-drawer-panel">
        <header><h2>User details</h2><button type="button" className="ad-icon-btn" onClick={onClose} aria-label="Close">✕</button></header>
        {error && !u ? <ErrorState error={error} onRetry={reload} /> : initial || !u ? <Skeleton rows={6} /> : (
          <>
            <div className="ad-user-head">
              <Avatar name={u.name} avatar={u.profilePicture} size={64} />
              <div>
                <h3>{u.name}</h3>
                <p>{u.email}</p>
                <div className="ad-badges"><Badge value={u.role}>{u.role === "admin" ? "Administrator" : "Member"}</Badge><Badge value={u.isActive ? "active" : "inactive"}>{u.isActive ? "Active" : "Deactivated"}</Badge></div>
              </div>
            </div>
            <dl className="ad-facts">
              <div><dt>Joined</dt><dd>{formatDate(u.createdAt)}</dd></div>
              {u.deactivatedAt && <div><dt>Deactivated</dt><dd>{formatDate(u.deactivatedAt)}</dd></div>}
              <div><dt>Published stories</dt><dd>{u.publishedStories}</dd></div>
              <div><dt>All stories</dt><dd>{u.totalStories}</dd></div>
              <div><dt>Reviews</dt><dd>{u.reviews}</dd></div>
              <div><dt>Saved places</dt><dd>{u.saved}</dd></div>
              <div><dt>Reports filed</dt><dd>{u.reportsMade}</dd></div>
            </dl>
            <h3 className="ad-sub">Recent stories</h3>
            {u.recentStories.length === 0 ? <p className="ad-muted">No stories yet.</p> : (
              <ul className="ad-list">{u.recentStories.map((s) => <li key={s.slug}><div><strong>{s.title}</strong><span>{formatDate(s.createdAt)}</span></div><Badge value={s.status} /></li>)}</ul>
            )}
            <div className="ad-drawer-actions">
              {u.id === me.id ? <p className="ad-muted">This is your own account, so it cannot be deactivated here.</p> : u.isActive ? (
                <button type="button" className="danger-btn" onClick={() => setConfirm(true)}><Ban size={16} aria-hidden="true" /> Deactivate account</button>
              ) : (
                <button type="button" className="primary-btn" onClick={() => setConfirm(true)}><CheckCircle2 size={16} aria-hidden="true" /> Reactivate account</button>
              )}
            </div>
            <p className="ad-muted">Accounts are deactivated, never deleted. Role changes are made only with the server script <code>npm run user:admin</code>.</p>
            <ConfirmDialog
              open={confirm} busy={busy} tone={u.isActive ? "danger" : "primary"} confirmLabel={u.isActive ? "Deactivate" : "Reactivate"}
              title={u.isActive ? `Deactivate ${u.name}?` : `Reactivate ${u.name}?`} onCancel={() => setConfirm(false)} onConfirm={toggle}
            >
              {u.isActive ? "They will be signed out everywhere and will not be able to log in. Their stories and reviews stay as they are." : "They will be able to log in again."}
            </ConfirmDialog>
          </>
        )}
      </div>
    </div>
  );
}

export default function UsersPage() {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const q = useDebounced(search);
  const { data, error, initial, refreshing, reload } = useList(
    () => adminApi.users({ search: q, role, status, page, pageSize: PAGE_SIZE }),
    [q, role, status, page]
  );
  const filtered = !!(q || role || status);

  return (
    <>
      <PageHeader title="Users" subtitle="Everyone registered on Globe Roam." />
      <Card>
        <div className="ad-toolbar">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search name or email" />
          <Select label="Role" value={role} onChange={(v) => { setRole(v); setPage(1); }} options={[["", "All roles"], ["user", "Members"], ["admin", "Administrators"]]} />
          <Select label="Account status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[["", "Any status"], ["active", "Active"], ["inactive", "Deactivated"]]} />
        </div>
        {error && !data ? <ErrorState error={error} onRetry={reload} /> : initial ? <Skeleton /> : data.users.length === 0 ? (
          <EmptyState icon={UserRound} title={filtered ? "No users match" : "No users yet"} text={filtered ? "Try a different search or filter." : "Registered accounts appear here."} />
        ) : (
          <div className={`ad-table-wrap ${refreshing ? "is-refreshing" : ""}`}>
            <table className="ad-table">
              <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Joined</th><th className="num">Published</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {data.users.map((u) => (
                  <tr key={u.id}>
                    <td data-label="User"><div className="ad-person"><Avatar name={u.name} avatar={u.profilePicture} size={34} /><div><strong>{u.name}</strong><span>{u.email}</span></div></div></td>
                    <td data-label="Role"><Badge value={u.role}>{u.role === "admin" ? "Admin" : "Member"}</Badge></td>
                    <td data-label="Status"><Badge value={u.isActive ? "active" : "inactive"}>{u.isActive ? "Active" : "Deactivated"}</Badge></td>
                    <td data-label="Joined">{formatDate(u.createdAt)}</td>
                    <td data-label="Published stories" className="num">{u.publishedStories}</td>
                    <td className="act"><button type="button" className="secondary-btn small" onClick={() => setSelected(u.id)}>View</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPage={setPage} />}
      </Card>
      {selected && <UserDetail id={selected} onClose={() => setSelected(null)} onChanged={reload} />}
    </>
  );
}
