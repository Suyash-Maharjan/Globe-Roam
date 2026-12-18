import { Link } from "react-router-dom";
import { BookOpenCheck, Clock, Flag, Mail, MapPin, Star, Users } from "lucide-react";
import { adminApi } from "../adminApi";
import { useList } from "../hooks";
import { BarChart, Card, EmptyState, ErrorState, PageHeader, Skeleton, StatCard, Badge } from "../ui";
import { formatDate } from "../../lib/text";
import { destinationName } from "../../lib/names";

const shortDay = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export default function Overview() {
  const { data, error, initial, reload } = useList(() => adminApi.overview(), []);
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  const t = data?.totals;
  const tasks = data ? [
    { label: "Stories waiting for approval", n: t.pendingStories, to: "/admin/blog?status=pending", icon: BookOpenCheck },
    { label: "Open reports to review", n: t.openReports, to: "/admin/reports?status=open", icon: Flag },
    { label: "New contact messages", n: t.newMessages, to: "/admin/messages?status=new", icon: Mail },
  ] : [];
  const signups = data?.signupsByDay || [];
  const ratingTotal = data?.ratingDistribution.reduce((n, r) => n + r.count, 0) || 0;

  return (
    <>
      <PageHeader title="Overview" subtitle="Live figures from the Globe Roam database." />
      <div className="ad-stats">
        <StatCard icon={Users} label="Registered users" value={t?.users} hint={t && `${t.activeUsers} active`} to="/admin/users" />
        <StatCard icon={BookOpenCheck} label="Published blogs" value={t?.publishedStories} tone="green" to="/admin/blog?status=published" />
        <StatCard icon={Clock} label="Pending submissions" value={t?.pendingStories} tone="blue" to="/admin/blog?status=pending" />
        <StatCard icon={MapPin} label="Destinations" value={t?.destinations} hint={t && `${t.activeDestinations} visible`} tone="bronze" to="/admin/destinations" />
        <StatCard icon={Star} label="Reviews" value={t?.reviews} hint={t?.averageRating ? `${t.averageRating} average` : "No ratings yet"} tone="bronze" to="/admin/reviews" />
        <StatCard icon={Flag} label="Reported content" value={t?.reportedContent} hint={t && `${t.openReports} open report${t.openReports === 1 ? "" : "s"}`} tone="red" to="/admin/reports" />
      </div>

      {initial ? <Card><Skeleton rows={6} /></Card> : (
        <>
          <div className="ad-grid">
            <Card title="Moderation tasks">
              {tasks.every((x) => x.n === 0) ? (
                <EmptyState title="Nothing waiting" text="No pending stories, open reports or new messages." />
              ) : (
                <ul className="ad-tasks">
                  {tasks.map(({ label, n, to, icon: Icon }) => (
                    <li key={label}>
                      <Link to={to}><Icon size={18} aria-hidden="true" /><span>{label}</span><strong className={n ? "has" : ""}>{n}</strong></Link>
                    </li>
                  ))}
                </ul>
              )}
              {data.pendingStories.length > 0 && (
                <>
                  <h3 className="ad-sub">Oldest pending stories</h3>
                  <ul className="ad-list">
                    {data.pendingStories.map((s) => (
                      <li key={s.slug}><Link to={`/admin/blog?status=pending&open=${s.slug}`}><strong>{s.title}</strong><span>{s.authorName} · {formatDate(s.createdAt)}</span></Link></li>
                    ))}
                  </ul>
                </>
              )}
            </Card>

            <Card title="New registrations, last 14 days">
              {signups.reduce((n, d) => n + d.n, 0) === 0 ? (
                <EmptyState icon={Users} title="No new registrations" text="No one has registered in the last 14 days." />
              ) : (
                <>
                  <BarChart ariaLabel="Registrations per day for the last 14 days" data={signups.map((d) => ({ label: shortDay(d.day), value: d.n }))} />
                  <div className="ad-chart-axis"><span>{shortDay(signups[0].day)}</span><span>{shortDay(signups[signups.length - 1].day)}</span></div>
                </>
              )}
            </Card>
          </div>

          <div className="ad-grid">
            <Card title="Stories by status">
              {Object.values(data.storiesByStatus).every((n) => n === 0) ? (
                <EmptyState title="No stories yet" text="Community stories will be counted here." />
              ) : (
                <ul className="ad-hbars">
                  {["published", "pending", "draft", "rejected"].map((s) => (
                    <li key={s}>
                      <span>{s[0].toUpperCase() + s.slice(1)}</span>
                      <div><i className={`tone-${{ published: "green", pending: "blue", draft: "grey", rejected: "red" }[s]}`} style={{ width: `${(data.storiesByStatus[s] / Math.max(1, ...Object.values(data.storiesByStatus))) * 100}%` }} /></div>
                      <b>{data.storiesByStatus[s]}</b>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Review ratings">
              {ratingTotal === 0 ? <EmptyState icon={Star} title="No reviews yet" text="Ratings will appear once travellers review destinations." /> : (
                <ul className="ad-hbars">
                  {[...data.ratingDistribution].reverse().map((r) => (
                    <li key={r.rating}><span>{r.rating} ★</span><div><i className="tone-bronze" style={{ width: `${(r.count / Math.max(1, ...data.ratingDistribution.map((x) => x.count))) * 100}%` }} /></div><b>{r.count}</b></li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="ad-grid">
            <Card title="Recent registrations" action={<Link to="/admin/users" className="ad-link">All users</Link>}>
              {data.recentUsers.length === 0 ? <EmptyState icon={Users} title="No users" /> : (
                <ul className="ad-list">
                  {data.recentUsers.map((u) => (
                    <li key={u.id}><div><strong>{u.name}</strong><span>{u.email} · {formatDate(u.createdAt)}</span></div>{u.role === "admin" && <Badge value="admin">Admin</Badge>}</li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Recently published stories" action={<Link to="/admin/blog" className="ad-link">Blog management</Link>}>
              {data.recentStories.length === 0 ? <EmptyState title="No published stories" text="Approved stories will be listed here." /> : (
                <ul className="ad-list">
                  {data.recentStories.map((s) => (
                    <li key={s.slug}><Link to={`/blog/${s.slug}`}><strong>{s.title}</strong><span>{s.authorName} · {destinationName(s.destination)} · {formatDate(s.createdAt)}</span></Link></li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </>
  );
}
