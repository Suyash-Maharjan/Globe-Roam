import { useState } from "react";
import { KeyRound } from "lucide-react";
import { useAuth } from "../../auth";
import { useToast } from "../../toast";

const EMPTY = { currentPassword: "", newPassword: "", confirm: "" };

export default function ChangePasswordForm() {
  const { changePassword } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
    setFormError("");
  };

  async function submit(e) {
    e.preventDefault();
    const found = {};
    if (!form.currentPassword) found.currentPassword = "Enter your current password.";
    if (form.newPassword.length < 8) found.newPassword = "New password must be at least 8 characters.";
    else if (form.newPassword === form.currentPassword) found.newPassword = "New password must be different from the current one.";
    if (form.confirm !== form.newPassword) found.confirm = "Passwords do not match.";
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    const res = await changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
    setBusy(false);
    if (res.ok) {
      setForm(EMPTY);
      toast.success("Password changed. Other devices have been signed out.");
    } else if (res.errors) {
      setErrors(res.errors);
    } else {
      setFormError(res.error);
    }
  }

  return (
    <div className="profile-panel">
      <div className="profile-panel-head">
        <h2>Account <span>Security</span></h2>
      </div>
      <form className="password-form" onSubmit={submit} noValidate aria-label="Change password">
        <div className="field">
          <label htmlFor="pw-current">Current password</label>
          <input id="pw-current" type="password" autoComplete="current-password" value={form.currentPassword} onChange={set("currentPassword")} aria-invalid={!!errors.currentPassword} />
          {errors.currentPassword && <p className="field-error" role="alert">{errors.currentPassword}</p>}
        </div>
        <div className="field">
          <label htmlFor="pw-new">New password</label>
          <input id="pw-new" type="password" autoComplete="new-password" value={form.newPassword} onChange={set("newPassword")} aria-invalid={!!errors.newPassword} aria-describedby="pw-hint" />
          <p className="field-hint" id="pw-hint">At least 8 characters.</p>
          {errors.newPassword && <p className="field-error" role="alert">{errors.newPassword}</p>}
        </div>
        <div className="field">
          <label htmlFor="pw-confirm">Confirm new password</label>
          <input id="pw-confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} aria-invalid={!!errors.confirm} />
          {errors.confirm && <p className="field-error" role="alert">{errors.confirm}</p>}
        </div>
        {formError && <p className="field-error" role="alert">{formError}</p>}
        <div className="profile-edit-actions">
          <button type="submit" className="primary-btn" disabled={busy}>
            <KeyRound size={16} aria-hidden="true" /> {busy ? "Saving…" : "Change password"}
          </button>
        </div>
        <p className="fine-print">After a change, every other device you were logged in on is signed out. Forgotten-password email recovery is not set up yet (it needs an email service).</p>
      </form>
    </div>
  );
}
