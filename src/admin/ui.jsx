import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, Search, X } from "lucide-react";
import { errorMessage } from "../services/api";

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="ad-page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="ad-page-actions">{actions}</div>}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, hint, tone = "forest", to }) {
  const body = (
    <>
      <span className={`ad-stat-icon tone-${tone}`}><Icon size={20} aria-hidden="true" /></span>
      <div>
        <span className="ad-stat-label">{label}</span>
        <strong className="ad-stat-value">{value ?? "–"}</strong>
        {hint && <span className="ad-stat-hint">{hint}</span>}
      </div>
    </>
  );
  return to ? <Link to={to} className="ad-stat">{body}</Link> : <div className="ad-stat">{body}</div>;
}

export function Card({ title, action, children, className = "" }) {
  return (
    <section className={`ad-card ${className}`}>
      {(title || action) && (
        <header className="ad-card-head">
          {title && <h2>{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

const TONES = {
  published: "green", active: "green", resolved: "green", read: "grey", user: "grey",
  pending: "blue", reviewing: "blue", new: "blue",
  draft: "grey", dismissed: "grey",
  rejected: "red", inactive: "red", open: "amber", admin: "bronze",
};
const LABELS = { pending: "Pending review", inactive: "Deactivated" };
export function Badge({ value, children }) {
  return <span className={`ad-badge tone-${TONES[value] || "grey"}`}>{children || LABELS[value] || value}</span>;
}

export function Skeleton({ rows = 5 }) {
  return (
    <div className="ad-skeleton" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <div key={i} style={{ width: `${92 - (i % 3) * 14}%` }} />)}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, text }) {
  return (
    <div className="ad-empty">
      <Icon size={30} strokeWidth={1.4} aria-hidden="true" />
      <strong>{title}</strong>
      {text && <p>{text}</p>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="ad-empty ad-error" role="alert">
      <AlertTriangle size={30} strokeWidth={1.4} aria-hidden="true" />
      <strong>{errorMessage(error, "Could not load this data.")}</strong>
      {onRetry && <button type="button" className="secondary-btn small" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = "Search…" }) {
  return (
    <label className="ad-search">
      <Search size={16} aria-hidden="true" />
      <input type="search" value={value} placeholder={placeholder} aria-label={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function Select({ value, onChange, label, options }) {
  return (
    <label className="ad-select">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

export function Tabs({ value, onChange, tabs }) {
  return (
    <div className="ad-tabs" role="tablist">
      {tabs.map(([id, label, count]) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} className={value === id ? "active" : ""} onClick={() => onChange(id)}>
          {label}{count != null && <span>{count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Pagination({ page, pageSize, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return total ? <p className="ad-count">{total} result{total === 1 ? "" : "s"}</p> : null;
  const from = (page - 1) * pageSize + 1;
  return (
    <nav className="ad-pager" aria-label="Pagination">
      <span>{from}–{Math.min(total, page * pageSize)} of {total}</span>
      <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft size={16} aria-hidden="true" /></button>
      <span>Page {page} of {pages}</span>
      <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight size={16} aria-hidden="true" /></button>
    </nav>
  );
}

// Modal confirmation. With `noteLabel` it also collects a short note (used when rejecting).
export function ConfirmDialog({ open, title, children, confirmLabel = "Confirm", tone = "danger", busy, noteLabel, onConfirm, onCancel }) {
  const [note, setNote] = useState("");
  const btn = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    btn.current?.focus();
    const onKey = (e) => e.key === "Escape" && onCancel();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div className="modal-backdrop ad-confirm" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="ad-confirm-title">
        <button type="button" className="modal-close" aria-label="Close" onClick={onCancel}><X size={18} aria-hidden="true" /></button>
        <h2 id="ad-confirm-title">{title}</h2>
        <div className="ad-confirm-body">{children}</div>
        {noteLabel && (
          <div className="field">
            <label htmlFor="ad-note">{noteLabel}</label>
            <textarea id="ad-note" rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        )}
        <div className="profile-edit-actions">
          <button type="button" className="secondary-btn" onClick={onCancel}>Cancel</button>
          <button type="button" ref={btn} className={tone === "danger" ? "danger-btn" : "primary-btn"} disabled={busy} onClick={() => onConfirm(note.trim())}>
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// Dependency-free SVG bar chart for real counts.
export function BarChart({ data, height = 150, ariaLabel }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 100 / data.length;
  return (
    <svg className="ad-chart" viewBox={`0 0 100 ${height / 3}`} preserveAspectRatio="none" role="img" aria-label={ariaLabel} style={{ height }}>
      {data.map((d, i) => {
        const h = (d.value / max) * (height / 3 - 6);
        return <rect key={d.label} x={i * w + w * 0.18} y={height / 3 - h} width={w * 0.64} height={Math.max(h, d.value ? 0.8 : 0)} rx="0.6" className={d.value ? "bar" : "bar zero"}><title>{`${d.label}: ${d.value}`}</title></rect>;
      })}
    </svg>
  );
}
