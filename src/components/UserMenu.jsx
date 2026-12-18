import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark, BookOpen, ChevronDown, LayoutDashboard, LogOut, User } from "lucide-react";
import Avatar from "./Avatar";

const ITEMS = [
  { to: "/profile", label: "My Profile", icon: User },
  { to: "/profile#stories", label: "My Stories", icon: BookOpen },
  { to: "/profile#saved", label: "Saved Places", icon: Bookmark },
];

// Desktop profile dropdown. Closes on outside click, Escape and after navigating.
export default function UserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function onPointer(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="user-menu" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`user-trigger ${open ? "open" : ""}`}
        aria-expanded={open}
        aria-controls="user-dropdown"
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
      >
        <Avatar name={user.name} avatar={user.avatar} size={34} />
        <span className="user-trigger-name">{user.name}</span>
        <ChevronDown size={16} className="user-chevron" aria-hidden="true" />
      </button>

      <div id="user-dropdown" className={`user-dropdown ${open ? "open" : ""}`}>
        <div className="user-dropdown-head">
          <strong>{user.name}</strong>
          <span>{user.email}</span>
        </div>
        {ITEMS.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} onClick={() => setOpen(false)}>
            <Icon size={17} aria-hidden="true" /> {label}
          </Link>
        ))}
        {user.role === "admin" && (
          <Link to="/admin" onClick={() => setOpen(false)}>
            <LayoutDashboard size={17} aria-hidden="true" /> Admin Dashboard
          </Link>
        )}
        <div className="user-dropdown-divider" role="separator" />
        <button
          type="button"
          className="user-logout"
          onClick={() => {
            setOpen(false);
            onLogout();
          }}
        >
          <LogOut size={17} aria-hidden="true" /> Logout
        </button>
      </div>
    </div>
  );
}
