import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { useAuth } from "../../auth";
import { useToast } from "../../toast";
import {
  buildBackup, clearLegacy, importSaved, importStories, legacySavedFor, parseBackup, readLegacy,
} from "../../services/legacy";

// Optional helper for people who used the old browser-only version. Collapsed by default,
// and shown only when old data exists in this browser.
export default function LegacyImport({ onImported }) {
  const { user } = useAuth();
  const toast = useToast();
  const fileRef = useRef(null);
  const [source, setSource] = useState(() => readLegacy());
  const [checked, setChecked] = useState(() => new Set(source.stories.map((_, i) => i)));
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  const saved = legacySavedFor(user.email, source);
  const nothing = source.stories.length === 0 && saved.length === 0 && !source.hasAccounts;
  if (nothing && !report) return null;

  function download() {
    const blob = new Blob([buildBackup()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "globe-roam-old-data.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function loadFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      if (file.size > 2_000_000) throw new Error("That file is too large.");
      const parsed = parseBackup(await file.text());
      setSource(parsed);
      setChecked(new Set(parsed.stories.map((_, i) => i)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function run() {
    setBusy(true);
    setError("");
    const picked = source.stories.filter((_, i) => checked.has(i));
    const result = await importStories(picked);
    const savedCount = await importSaved(saved);
    setReport({ ...result, saved: savedCount });
    setBusy(false);
    if (result.imported || savedCount) {
      toast.success(`Imported ${result.imported} stories and ${savedCount} saved places.`);
      onImported();
    }
  }

  function wipe() {
    if (!window.confirm("Remove the old demo accounts, stories and saved places from this browser? Download a backup first if you want to keep them.")) return;
    clearLegacy();
    setSource({ stories: [], saved: {}, hasAccounts: false });
    setChecked(new Set());
    toast.info("Old browser data removed.");
  }

  return (
    <details className="legacy-import">
      <summary>Bring over stories from the old version</summary>
      <p className="fine-print">
        Earlier versions of Globe Roam kept everything in this browser only. Old demo accounts are not
        carried over (you have a real account now), but you can choose to republish your old stories
        and saved places under <strong>{user.email}</strong>. Nothing is imported unless you press the button.
      </p>

      {source.stories.length > 0 && (
        <ul className="legacy-list">
          {source.stories.map((s, i) => (
            <li key={`${s.title}-${i}`}>
              <label>
                <input
                  type="checkbox"
                  checked={checked.has(i)}
                  onChange={() => {
                    const next = new Set(checked);
                    if (next.has(i)) next.delete(i);
                    else next.add(i);
                    setChecked(next);
                  }}
                />{" "}
                {s.title}
              </label>
            </li>
          ))}
        </ul>
      )}
      {saved.length > 0 && <p className="fine-print">{saved.length} old saved place(s) for this email will also be imported.</p>}

      {error && <p className="field-error" role="alert">{error}</p>}
      {report && (
        <div role="status" className="legacy-report">
          <p className="form-success">Imported {report.imported} stories{report.saved ? ` and ${report.saved} saved places` : ""}.</p>
          {report.failed.length > 0 && (
            <ul>{report.failed.map((f) => <li key={f.title} className="field-error">{f.title}: {f.reason}</li>)}</ul>
          )}
        </div>
      )}

      <div className="legacy-actions">
        <button type="button" className="secondary-btn small" onClick={download}><Download size={15} aria-hidden="true" /> Download backup</button>
        <button type="button" className="secondary-btn small" onClick={() => fileRef.current?.click()}><Upload size={15} aria-hidden="true" /> Load backup file</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={loadFile} aria-label="Choose a backup file" />
        <button type="button" className="primary-btn small" disabled={busy || (checked.size === 0 && saved.length === 0)} onClick={run}>
          {busy ? "Importing…" : "Import into my account"}
        </button>
        <button type="button" className="story-delete" onClick={wipe}>Remove old data from this browser</button>
      </div>
    </details>
  );
}
