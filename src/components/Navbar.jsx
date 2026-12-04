
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "../auth";


function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const { user, logout } = useAuth();

  const isHome = location.pathname === "/";
  const isAuth =
  location.pathname === "/login" ||
  location.pathname === "/signup";

  const links = [
    { name: "Home", path: "/" },
    { name: "Destinations", path: "/destinations" },
    { name: "Blog", path: "/blog" },
    { name: "Contact", path: "/contact" },
  ];

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 40);
    }

    handleScroll();
    window.addEventListener("scroll", handleScroll);

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  function closeMenu() {
    setOpen(false);
  }

  return (
    <nav
        className={`navbar ${isHome ? "navbar-home" : "navbar-inner"} 
        ${scrolled && !isAuth ? "navbar-scrolled" : ""}
        ${open ? "menu-open" : ""}`}
    >
      <Link to="/" className="logo" onClick={closeMenu}>
        GLOBE<span>ROAM</span>
      </Link>

      <button
        className="menu-toggle"
        onClick={() => setOpen(!open)}
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
      >
        {open ? <X /> : <Menu />}
      </button>

    <div className={`nav-links ${open ? "active" : ""}`}>
    {location.pathname === "/login" ||
    location.pathname === "/signup" ? (
        <Link to="/" onClick={closeMenu}>
        Back to Home
        </Link>
    ) : (
        <>
        {links.map((link) => (
            <NavLink
            key={link.path}
            to={link.path}
            end={link.path === "/"}
            onClick={closeMenu}
            >
            {link.name}
            </NavLink>
        ))}

        {user ? (
          <>
            <span className="nav-user">Hi, {user.name.split(" ")[0]}</span>
            <button
              type="button"
              className="signup-link logout-btn"
              onClick={() => {
                logout();
                closeMenu();
              }}
            >
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className="login-link" onClick={closeMenu}>
              Login
            </Link>

            <Link to="/signup" className="signup-link" onClick={closeMenu}>
              Sign Up
            </Link>
          </>
        )}
        </>
    )}
    </div>
    </nav>
  );
}

export default Navbar;
