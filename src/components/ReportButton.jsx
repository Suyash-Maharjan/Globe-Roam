import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Flag, X } from "lucide-react";
import { useAuth } from "../auth";
import { useToast } from "../toast";
import { errorMessage } from "../services/api";
import { REPORT_REASONS, submitReport } from "../services/reports";

// "Report" link + dialog for a story (contentId = slug) or a review (contentId = id).
export default function ReportButton({ contentType, contentId, label = "Report" }) {
  const { user } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const firstRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    firstRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!user) {
    return (
      <Link className="report-link" to="/login" state={{ from: location.pathname, reason: "report" }}>
        <Flag size={14} aria-hidden="true" /> {label}
      </Link>
    );
  }

  async function submit(e) {
    e.preventDefault();
    if (!reason) {
      setError("Choose a reason.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await submitReport({ contentType, contentId, reason, description: description.trim() });
      setDone(true);
      toast.success("Report sent. Thank you for helping keep Globe Roam welcoming.");
    } catch (err) {
      setError(errorMessage(err, "Could not send your report."));
      if (err.code === "ALREADY_REPORTED") setDone(true);
    }
    setBusy(false);
  }

  return (
    <>
      <button type="button" className="report-link" onClick={() => { setOpen(true); setDone(false); setError(""); }}>
        <Flag size={14} aria-hidden="true" /> {label}
      </button>
      {open && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="report-title">
            <button type="button" className="modal-close" aria-label="Close" onClick={() => setOpen(false)}><X size={18} aria-hidden="true" /></button>
            <h2 id="report-title">Report this {contentType === "story" ? "story" : "review"}</h2>
            {done ? (
              <>
                <p className="form-success" role="status">{error || "Thank you. Our moderators will review your report."}</p>
                <div className="profile-edit-actions"><button type="button" className="primary-btn" onClick={() => setOpen(false)}>Close</button></div>
              </>
            ) : (
              <form onSubmit={submit} noValidate>
                <div className="field">
                  <label htmlFor="report-reason">Reason</label>
                  <select id="report-reason" ref={firstRef} value={reason} onChange={(e) => { setReason(e.target.value); setError(""); }}>
                    <option value="">Choose a reason…</option>
                    {REPORT_REASONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="report-desc">Details <small>(optional)</small></label>
                  <textarea id="report-desc" rows={3} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
                  <p className="field-hint">{description.length}/500</p>
                </div>
                {error && <p className="field-error" role="alert">{error}</p>}
                <div className="profile-edit-actions">
                  <button type="button" className="secondary-btn" onClick={() => setOpen(false)}>Cancel</button>
                  <button type="submit" className="primary-btn" disabled={busy}>{busy ? "Sending…" : "Send report"}</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
