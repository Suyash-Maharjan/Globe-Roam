import { Link, NavLink, useLocation } from "react-router-dom";
import { Bookmark, BookOpen, LayoutDashboard, LogOut, Menu, User, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "../auth";
import Avatar from "./Avatar";
import UserMenu from "./UserMenu";

const LINKS = [
  { name: "Home", path: "/" },
  { name: "Destinations", path: "/destinations" },
  { name: "Plan a Trip", path: "/planner" },
  { name: "Book Travel", path: "/book" },
  { name: "Blog", path: "/blog" },
  { name: "Contact", path: "/contact" },
];

const ACCOUNT_LINKS = [
  { to: "/profile", label: "My Profile", icon: User },
  { to: "/profile#stories", label: "My Stories", icon: BookOpen },
  { to: "/profile#saved", label: "Saved Places", icon: Bookmark },
];

function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const { user, ready, logout } = useAuth();

  const isHome = location.pathname === "/";
  const isAuth = location.pathname === "/login" || location.pathname === "/signup";

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 40);
    }
    handleScroll();
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Escape closes the mobile menu.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  function closeMenu() {
    setOpen(false);
  }

  function handleLogout() {
    closeMenu();
    logout(); // protected pages redirect home (see RequireAuth)
  }

  return (
    <nav
      className={`navbar ${isHome ? "navbar-home" : "navbar-inner"} ${
        scrolled && !isAuth ? "navbar-scrolled" : ""
      } ${open ? "menu-open" : ""}`}
      aria-label="Main"
    >
      <Link to="/" className="logo" onClick={closeMenu}>
        GLOBE<span>ROAM</span>
      </Link>

      <button
        className="menu-toggle"
        onClick={() => setOpen(!open)}
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="nav-links"
      >
        {open ? <X /> : <Menu />}
      </button>

      <div id="nav-links" className={`nav-links ${open ? "active" : ""}`}>
        {isAuth ? (
          <Link to="/" onClick={closeMenu}>
            Back to Home
          </Link>
        ) : (
          <>
            <div className="nav-main">
              {LINKS.map((link) => (
                <NavLink key={link.path} to={link.path} end={link.path === "/"} onClick={closeMenu}>
                  {link.name}
                </NavLink>
              ))}
            </div>

            {!ready ? null : user ? (
              <>
                {/* Desktop: avatar + name + dropdown */}
                <UserMenu user={user} onLogout={handleLogout} />

                {/* Mobile: account section inside the hamburger panel */}
                <div className="nav-account-mobile">
                  <div className="nav-account-head">
                    <Avatar name={user.name} avatar={user.avatar} size={42} />
                    <div>
                      <strong>{user.name}</strong>
                      <span>{user.email}</span>
                    </div>
                  </div>
                  {ACCOUNT_LINKS.map(({ to, label, icon: Icon }) => (
                    <Link key={to} to={to} onClick={closeMenu}>
                      <Icon size={18} aria-hidden="true" /> {label}
                    </Link>
                  ))}
                  {user.role === "admin" && (
                    <Link to="/admin" onClick={closeMenu}>
                      <LayoutDashboard size={18} aria-hidden="true" /> Admin Dashboard
                    </Link>
                  )}
                  <button type="button" className="user-logout" onClick={handleLogout}>
                    <LogOut size={18} aria-hidden="true" /> Logout
                  </button>
                </div>
              </>
            ) : (
              <div className="nav-auth">
                <Link to="/login" className="login-link" onClick={closeMenu}>
                  Login
                </Link>
                <Link to="/signup" className="signup-link" onClick={closeMenu}>
                  Join Us
                </Link>
              </div>
            )}
          </>
        )}
      </div>
    </nav>
  );
}

export default Navbar;
