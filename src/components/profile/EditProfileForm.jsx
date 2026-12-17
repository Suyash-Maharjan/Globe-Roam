import { useState } from "react";
import { Check } from "lucide-react";
import Avatar from "../Avatar";
import { PRESET_AVATARS } from "../../lib/avatar";
import { NAME_LIMITS, validateProfile } from "../../lib/profile";
import { useAuth } from "../../auth";
import { useToast } from "../../toast";

function initialState(user) {
  const avatar = user.avatar || "";
  const isPreset = avatar.startsWith("preset:");
  return {
    name: user.name,
    preset: isPreset ? avatar.slice(7) : "",
    url: avatar && !isPreset ? avatar : "",
  };
}

// Edit display name and picture. Email is shown read-only. Passwords are changed in the Security tab.
export default function EditProfileForm({ onClose }) {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(() => initialState(user));
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);

  // Live preview of what the avatar will look like.
  const { clean } = validateProfile(form);
  const preview = form.url.trim() && !validateProfile(form).errors.url ? clean.avatar : form.preset ? `preset:${form.preset}` : "";

  function set(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setStatus({ type: "", text: "" });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setStatus({ type: "", text: "" });
    const result = await updateProfile(form);
    setBusy(false);
    if (result.ok) {
      setErrors({});
      setStatus({ type: "success", text: "Profile updated." });
      toast.success("Profile updated.");
    } else if (result.errors) {
      setErrors(result.errors);
      setStatus({ type: "error", text: "Please fix the highlighted fields." });
    } else {
      setStatus({ type: "error", text: result.error || "Something went wrong. Please try again." });
    }
  }

  return (
    <form className="profile-edit" onSubmit={handleSubmit} noValidate aria-label="Edit profile">
      <div className="profile-edit-grid">
        <div className="field">
          <label htmlFor="pf-name">Display name</label>
          <input
            id="pf-name"
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            maxLength={NAME_LIMITS.max + 10}
            autoComplete="name"
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "pf-name-err" : undefined}
          />
          {errors.name && <p className="field-error" id="pf-name-err" role="alert">{errors.name}</p>}
        </div>

        <div className="field">
          <label htmlFor="pf-email">Email</label>
          <input id="pf-email" value={user.email} readOnly disabled aria-describedby="pf-email-hint" />
          <p className="field-hint" id="pf-email-hint">Your email cannot be changed here.</p>
        </div>
      </div>

      <fieldset className="field avatar-field">
        <legend>Profile picture</legend>
        <div className="avatar-edit">
          <Avatar name={form.name || user.name} avatar={preview} size={72} />
          <div className="avatar-edit-controls">
            <div className="avatar-presets" role="group" aria-label="Avatar colour">
              {PRESET_AVATARS.map((p) => {
                const selected = (form.preset || "bronze") === p.id && !form.url.trim();
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={selected ? "selected" : ""}
                    style={{ background: p.bg }}
                    aria-label={`${p.label} initials avatar`}
                    aria-pressed={selected}
                    onClick={() => setForm((f) => ({ ...f, preset: p.id, url: "" }))}
                  >
                    {selected && <Check size={14} aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
            <label htmlFor="pf-url" className="avatar-url-label">Or use a picture link <small>(optional)</small></label>
            <input
              id="pf-url"
              type="url"
              inputMode="url"
              placeholder="https://…"
              value={form.url}
              onChange={(e) => set("url", e.target.value)}
              aria-invalid={!!errors.url}
              aria-describedby={errors.url ? "pf-url-err" : "pf-url-hint"}
            />
            {errors.url ? (
              <p className="field-error" id="pf-url-err" role="alert">{errors.url}</p>
            ) : (
              <p className="field-hint" id="pf-url-hint">Link to an image you have the right to use. If it cannot load, your initials are shown.</p>
            )}
          </div>
        </div>
      </fieldset>

      {status.text && (
        <p className={status.type === "success" ? "form-success" : "field-error"} role={status.type === "success" ? "status" : "alert"}>
          {status.text}
        </p>
      )}

      <div className="profile-edit-actions">
        <button type="button" className="secondary-btn" onClick={onClose}>
          {status.type === "success" ? "Done" : "Cancel"}
        </button>
        <button type="submit" className="primary-btn" disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </button>
      </div>
      <p className="fine-print profile-edit-note">
        To change your password, open the Security tab on your profile.
      </p>
    </form>
  );
}
