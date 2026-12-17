import { Bookmark } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { useSavedPlaces } from "../hooks/useSavedPlaces";

// Save / unsave a destination. Logged-out users are sent to login first.
// variant "icon" is a round button for cards; "pill" shows a text label.
export default function BookmarkButton({ slug, name, variant = "icon" }) {
  const { user } = useAuth();
  const { isSaved, toggle } = useSavedPlaces();
  const navigate = useNavigate();
  const location = useLocation();
  const saved = !!user && isSaved(slug);

  function handleClick(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      navigate("/login", { state: { from: location.pathname, reason: "save" } });
      return;
    }
    toggle(slug);
  }

  const label = saved ? `Remove ${name} from saved places` : `Save ${name} to saved places`;

  return (
    <button
      type="button"
      className={`bookmark-btn bookmark-${variant} ${saved ? "saved" : ""}`}
      onClick={handleClick}
      aria-pressed={saved}
      aria-label={label}
      title={saved ? "Saved" : "Save place"}
    >
      <Bookmark size={variant === "pill" ? 16 : 18} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
      {variant === "pill" && <span>{saved ? "Saved" : "Save place"}</span>}
    </button>
  );
}
