import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Pencil } from "lucide-react";
import Avatar from "../components/Avatar";
import EditProfileForm from "../components/profile/EditProfileForm";
import MyStoriesPanel from "../components/profile/MyStoriesPanel";
import SavedPlacesPanel from "../components/profile/SavedPlacesPanel";
import { useAuth } from "../auth";
import { useAsync } from "../hooks/useAsync";
import { useSavedPlaces } from "../hooks/useSavedPlaces";
import { listStoriesByAuthor } from "../services/stories";

function memberSince(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", { year: "numeric", month: "long" });
}

export default function Profile() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const { count: savedCount } = useSavedPlaces();
  const { data, loading, reload } = useAsync(() => listStoriesByAuthor(user.email), `profile-${user.email}`);

  const tab = location.hash === "#saved" ? "saved" : "stories";
  const stories = data || [];
  const since = memberSince(user.joinedAt);

  function selectTab(next) {
    navigate({ pathname: "/profile", hash: next === "saved" ? "#saved" : "#stories" }, { replace: true });
  }

  return (
    <main className="profile-page">
      <section className="profile-banner">
        <div className="profile-identity">
          <Avatar name={user.name} avatar={user.avatar} size={112} className="profile-avatar" />
          <div className="profile-id-text">
            <p className="eyebrow">YOUR PROFILE</p>
            <h1>{user.name}</h1>
            <p className="profile-email">{user.email}</p>
            {since && <p className="profile-since">Member since {since}</p>}
          </div>
          <button
            type="button"
            className="profile-edit-btn"
            onClick={() => setEditing((e) => !e)}
            aria-expanded={editing}
            aria-controls="edit-profile"
          >
            <Pencil size={15} aria-hidden="true" /> {editing ? "Close editor" : "Edit profile"}
          </button>
        </div>

        <dl className="profile-stats">
          <div><dt>Published stories</dt><dd>{loading ? "–" : stories.length}</dd></div>
          <div><dt>Saved destinations</dt><dd>{savedCount}</dd></div>
        </dl>
      </section>

      {editing && (
        <section className="profile-edit-wrap" id="edit-profile">
          <EditProfileForm onClose={() => setEditing(false)} />
        </section>
      )}

      <section className="profile-body">
        <div className="profile-tabs" role="tablist" aria-label="Profile sections">
          <button id="tab-stories" role="tab" type="button" aria-selected={tab === "stories"} aria-controls="panel-profile" className={tab === "stories" ? "active" : ""} onClick={() => selectTab("stories")}>
            My Stories <span>{loading ? "" : stories.length}</span>
          </button>
          <button id="tab-saved" role="tab" type="button" aria-selected={tab === "saved"} aria-controls="panel-profile" className={tab === "saved" ? "active" : ""} onClick={() => selectTab("saved")}>
            Saved Places <span>{savedCount}</span>
          </button>
        </div>

        <div id="panel-profile" role="tabpanel" aria-labelledby={`tab-${tab}`}>
          {tab === "stories" ? (
            <MyStoriesPanel stories={stories} loading={loading} onChanged={reload} />
          ) : (
            <SavedPlacesPanel />
          )}
        </div>
      </section>
    </main>
  );
}
