import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Pencil } from "lucide-react";
import Avatar from "../components/Avatar";
import EditProfileForm from "../components/profile/EditProfileForm";
import MyStoriesPanel from "../components/profile/MyStoriesPanel";
import SavedPlacesPanel from "../components/profile/SavedPlacesPanel";
import ChangePasswordForm from "../components/profile/ChangePasswordForm";
import { errorMessage } from "../services/api";
import { useAuth } from "../auth";
import { useAsync } from "../hooks/useAsync";
import { useSavedPlaces } from "../hooks/useSavedPlaces";
import { listMyStories } from "../services/stories";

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
  const { data, error, loading, reload } = useAsync(listMyStories, `profile-${user.id}`);

  const tab = location.hash === "#saved" ? "saved" : location.hash === "#security" ? "security" : "stories";
  const stories = data || [];
  const publishedCount = stories.filter((s) => s.status === "published").length;
  const since = memberSince(user.joinedAt);

  function selectTab(next) {
    navigate({ pathname: "/profile", hash: `#${next}` }, { replace: true });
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
          <div><dt>Published stories</dt><dd>{loading ? "–" : publishedCount}</dd></div>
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
          <button id="tab-security" role="tab" type="button" aria-selected={tab === "security"} aria-controls="panel-profile" className={tab === "security" ? "active" : ""} onClick={() => selectTab("security")}>
            Security
          </button>
        </div>

        <div id="panel-profile" role="tabpanel" aria-labelledby={`tab-${tab}`}>
          {tab === "stories" ? (
            error ? (
              <div className="community-empty">
                <p>{errorMessage(error, "Could not load your stories.")}</p>
                <button type="button" className="secondary-btn" onClick={reload}>Try again</button>
              </div>
            ) : (
              <MyStoriesPanel stories={stories} loading={loading} onChanged={reload} />
            )
          ) : tab === "saved" ? (
            <SavedPlacesPanel />
          ) : (
            <ChangePasswordForm />
          )}
        </div>
      </section>
    </main>
  );
}
