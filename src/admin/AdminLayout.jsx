import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ExternalLink, FileText, Flag, LayoutDashboard, LogOut, Mail, MapPin, Menu, PanelLeftClose, PanelLeftOpen, Settings, Star, Users, X } from "lucide-react";
import Avatar from "../components/Avatar";
import { useAuth } from "../auth";
import { adminApi } from "./adminApi";

const NAV = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/users", label: "Users", icon: Users },
  { to: "/admin/blog", label: "Blog Management", icon: FileText, badge: "pendingStories" },
  { to: "/admin/destinations", label: "Destinations", icon: MapPin },
  { to: "/admin/reviews", label: "Reviews", icon: Star },
  { to: "/admin/reports", label: "Reports", icon: Flag, badge: "openReports" },
  { to: "/admin/messages", label: "Contact Messages", icon: Mail, badge: "newMessages" },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

// Always start with the navigation visible. A previously saved collapsed
// preference can otherwise leave first-time admin users with an icon-only rail.
function readCollapsed() {
  return false;
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawer, setDrawer] = useState(false);
  const [counts, setCounts] = useState({});

  // Sidebar badges: real counts (refreshed when moving between sections).
  useEffect(() => {
    let alive = true;
    adminApi.overview().then((o) => alive && setCounts(o.totals), () => {});
    return () => {
      alive = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    setDrawer(false); // eslint-disable-line react-hooks/set-state-in-effect
  }, [location.pathname]);

  function toggleCollapsed() {
    setCollapsed((c) => {
      try {
        localStorage.setItem("globeroam_admin_collapsed", c ? "0" : "1");
      } catch {
        /* storage may be unavailable */
      }
      return !c;
    });
  }

  async function handleLogout() {
    if (await logout()) navigate("/");
  }

  return (
    <div className={`admin ${collapsed ? "is-collapsed" : ""} ${drawer ? "drawer-open" : ""}`}>
      <aside className="ad-sidebar" aria-label="Admin navigation">
        <div className="ad-brand">
          <Link to="/admin" aria-label="Globe Roam admin home">GLOBE<span>ROAM</span></Link>
          <small>Admin</small>
          <button type="button" className="ad-drawer-close" aria-label="Close menu" onClick={() => setDrawer(false)}><X size={20} aria-hidden="true" /></button>
        </div>
        <nav>
          {NAV.map(({ to, label, icon: Icon, end, badge }) => (
            <NavLink key={to} to={to} end={end} title={label} className={({ isActive }) => (isActive ? "active" : "")}>
              <Icon size={19} aria-hidden="true" />
              <span className="ad-nav-label">{label}</span>
              {badge && counts[badge] > 0 && <em className="ad-nav-badge" aria-label={`${counts[badge]} waiting`}>{counts[badge]}</em>}
            </NavLink>
          ))}
        </nav>
        <div className="ad-side-foot">
          <Link to="/" title="View public site"><ExternalLink size={17} aria-hidden="true" /><span className="ad-nav-label">View public site</span></Link>
        </div>
      </aside>
      {drawer && <button type="button" className="ad-overlay" aria-label="Close menu" onClick={() => setDrawer(false)} />}

      <div className="ad-main">
        <header className="ad-topbar">
          <button type="button" className="ad-icon-btn ad-collapse" onClick={toggleCollapsed} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            {collapsed ? <PanelLeftOpen size={19} aria-hidden="true" /> : <PanelLeftClose size={19} aria-hidden="true" />}
          </button>
          <button type="button" className="ad-icon-btn ad-burger" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu size={20} aria-hidden="true" /></button>
          <span className="ad-topbar-title">Travel management</span>
          <div className="ad-admin">
            <Avatar name={user.name} avatar={user.avatar} size={34} />
            <div className="ad-admin-text"><strong>{user.name}</strong><span>Administrator</span></div>
            <button type="button" className="ad-logout" onClick={handleLogout}><LogOut size={16} aria-hidden="true" /> <span>Logout</span></button>
          </div>
        </header>
        <main className="ad-content"><Outlet /></main>
      </div>
    </div>
  );
}
