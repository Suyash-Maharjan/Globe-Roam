import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, MapPin, Pencil, Plus } from "lucide-react";
import { errorMessage } from "../../services/api";
import { loadDestinations } from "../../services/destinations";
import { labelForInterest } from "../../data/destinations";
import { useToast } from "../../toast";
import { adminApi } from "../adminApi";
import { useList } from "../hooks";
import { Badge, Card, ConfirmDialog, EmptyState, ErrorState, PageHeader, SearchInput, Select, Skeleton } from "../ui";

export default function DestinationsPage() {
  const toast = useToast();
  const { data, error, initial, reload } = useList(() => adminApi.destinations(), []);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const list = (data?.destinations || []).filter((d) => {
    const s = search.trim().toLowerCase();
    return (!s || d.name.toLowerCase().includes(s) || d.province.toLowerCase().includes(s) || d.slug.includes(s)) && (!status || (status === "active") === d.isActive);
  });

  async function toggle() {
    setBusy(true);
    try {
      await adminApi.setDestinationActive(target.slug, !target.isActive);
      await loadDestinations().catch(() => {});
      toast.success(target.isActive ? `${target.name} is now hidden from the public site.` : `${target.name} is visible again.`);
      setTarget(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err, "Could not update the destination."));
      setTarget(null);
    }
    setBusy(false);
  }

  return (
    <>
      <PageHeader title="Destinations" subtitle="The places travellers can explore. Edits appear on the public site straight away." actions={<Link to="/admin/destinations/new" className="primary-btn small"><Plus size={16} aria-hidden="true" /> Add destination</Link>} />
      <Card>
        <div className="ad-toolbar">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, province or URL name" />
          <Select label="Visibility" value={status} onChange={setStatus} options={[["", "All"], ["active", "Visible"], ["inactive", "Hidden"]]} />
        </div>
        {error && !data ? <ErrorState error={error} onRetry={reload} /> : initial ? <Skeleton /> : list.length === 0 ? (
          <EmptyState icon={MapPin} title="No destinations match" text="Try a different search, or add a destination." />
        ) : (
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead><tr><th>Destination</th><th>Location</th><th>Categories</th><th className="num">Places</th><th>Activity</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {list.map((d) => (
                  <tr key={d.slug}>
                    <td data-label="Destination"><strong>{d.name}</strong><span className="ad-sub-line">/destinations/{d.slug}</span></td>
                    <td data-label="Location">{d.province}<span className="ad-sub-line">{d.region}</span></td>
                    <td data-label="Categories"><div className="ad-chips">{d.categories.map((c) => <span key={c}>{labelForInterest(c)}</span>)}</div></td>
                    <td data-label="Places" className="num">{d.attractions.length + (d.activities?.length || 0)}</td>
                    <td data-label="Activity"><span className="ad-sub-line">{d.usage.reviews} reviews · {d.usage.stories} stories · {d.usage.saves} saves</span></td>
                    <td data-label="Status"><Badge value={d.isActive ? "active" : "inactive"}>{d.isActive ? "Visible" : "Hidden"}</Badge></td>
                    <td className="act">
                      <Link to={`/admin/destinations/${d.slug}`} className="secondary-btn small"><Pencil size={14} aria-hidden="true" /> Edit</Link>{" "}
                      <button type="button" className="secondary-btn small" onClick={() => setTarget(d)}>{d.isActive ? <><EyeOff size={14} aria-hidden="true" /> Hide</> : <><Eye size={14} aria-hidden="true" /> Show</>}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <ConfirmDialog open={!!target} busy={busy} tone={target?.isActive ? "danger" : "primary"} confirmLabel={target?.isActive ? "Hide destination" : "Show destination"} title={target?.isActive ? `Hide ${target?.name}?` : `Show ${target?.name}?`} onCancel={() => setTarget(null)} onConfirm={toggle}>
        {target?.isActive ? "It disappears from listings, search and the planner, and no new reviews, stories or bookmarks can be added. Existing reviews, stories and saves are kept, and nothing is deleted." : "It becomes visible on the public site again."}
      </ConfirmDialog>
    </>
  );
}
