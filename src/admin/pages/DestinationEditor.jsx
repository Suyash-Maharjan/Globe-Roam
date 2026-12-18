import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Plus, Save, Trash2 } from "lucide-react";
import SmartImage from "../../components/SmartImage";
import { INTERESTS, REGION_TYPES } from "../../data/destinations";
import { errorMessage } from "../../services/api";
import { loadDestinations } from "../../services/destinations";
import { useToast } from "../../toast";
import { adminApi } from "../adminApi";
import { Card, ErrorState, PageHeader, Skeleton } from "../ui";

const blankItem = () => ({ id: "", name: "", desc: "", wiki: "", image: "", tags: [], cost: 1, slots: 1, when: "", visit: "", fee: "", tip: "", minDays: "", iconic: false });
const blank = () => ({ slug: "", name: "", province: "", region: "Hill", categories: [], wiki: "", image: "", tagline: "", short: "", overview: [""], bestTime: "", getThere: "", airport: "", tips: [], attractions: [], activities: [] });

const fromServer = (d) => ({
  ...blank(), ...d,
  wiki: d.wiki || "", image: d.image || "", bestTime: d.bestTime || "", getThere: d.getThere || "", airport: d.airport || "",
  overview: d.overview?.length ? d.overview : [""], tips: d.tips || [],
  attractions: (d.attractions || []).map((i) => ({ ...blankItem(), ...i, minDays: i.minDays ?? "", when: i.when || "" })),
  activities: (d.activities || []).map((i) => ({ ...blankItem(), ...i, minDays: i.minDays ?? "", when: i.when || "" })),
});
const cleanItem = ({ minDays, ...i }) => ({ ...i, ...(minDays !== "" && minDays != null ? { minDays: Number(minDays) } : {}), cost: Number(i.cost), slots: Number(i.slots) });
const toServer = (f) => ({ ...f, overview: f.overview.filter((p) => p.trim()), tips: f.tips.filter((t) => t.trim()), attractions: f.attractions.map(cleanItem), activities: f.activities.map(cleanItem) });

function Field({ label, children, hint, wide }) {
  return <label className={`ad-field ${wide ? "wide" : ""}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

function ItemEditor({ title, items, onChange }) {
  const set = (i, patch) => onChange(items.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  const toggleTag = (i, t) => set(i, { tags: items[i].tags.includes(t) ? items[i].tags.filter((x) => x !== t) : [...items[i].tags, t] });
  return (
    <Card title={title} action={<button type="button" className="secondary-btn small" onClick={() => onChange([...items, blankItem()])}><Plus size={14} aria-hidden="true" /> Add</button>}>
      {items.length === 0 && <p className="ad-muted">None yet.</p>}
      {items.map((it, i) => (
        <fieldset key={i} className="ad-item">
          <legend>{it.name || `New item ${i + 1}`}</legend>
          <div className="ad-form-grid">
            <Field label="Name"><input value={it.name} onChange={(e) => set(i, { name: e.target.value })} maxLength={100} /></Field>
            <Field label="Item id" hint="lowercase-with-dashes, unique here"><input value={it.id} onChange={(e) => set(i, { id: e.target.value })} maxLength={60} /></Field>
            <Field label="Description" wide><textarea rows={3} value={it.desc} onChange={(e) => set(i, { desc: e.target.value })} maxLength={800} /></Field>
            <Field label="Wikipedia article title" hint="Used to find a photo"><input value={it.wiki} onChange={(e) => set(i, { wiki: e.target.value })} /></Field>
            <Field label="Image URL (optional)" hint="Overrides the Wikipedia photo"><input value={it.image} onChange={(e) => set(i, { image: e.target.value })} placeholder="https://" /></Field>
            <Field label="Cost level"><select value={it.cost} onChange={(e) => set(i, { cost: e.target.value })}><option value={1}>1 – Free / low</option><option value={2}>2 – Modest</option><option value={3}>3 – Moderate</option><option value={4}>4 – Premium</option></select></Field>
            <Field label="Time needed"><select value={it.slots} onChange={(e) => set(i, { slots: e.target.value })}><option value={0.5}>Short stop</option><option value={1}>Half day</option><option value={2}>Full day</option></select></Field>
            <Field label="Best time of day"><select value={it.when} onChange={(e) => set(i, { when: e.target.value })}><option value="">Any</option><option value="morning">Morning</option><option value="evening">Evening</option></select></Field>
            <Field label="Minimum trip days" hint="Only for multi-day treks"><input type="number" min="1" max="14" value={it.minDays} onChange={(e) => set(i, { minDays: e.target.value })} /></Field>
            <Field label="Typical visit length"><input value={it.visit} onChange={(e) => set(i, { visit: e.target.value })} placeholder="1–2 hours" /></Field>
            <Field label="Fee note"><input value={it.fee} onChange={(e) => set(i, { fee: e.target.value })} placeholder="Ticket for foreign visitors" /></Field>
            <Field label="Tip" wide><input value={it.tip} onChange={(e) => set(i, { tip: e.target.value })} /></Field>
          </div>
          <div className="ad-checks" role="group" aria-label="Interest tags">
            {INTERESTS.map((t) => <label key={t.id}><input type="checkbox" checked={it.tags.includes(t.id)} onChange={() => toggleTag(i, t.id)} /> {t.label}</label>)}
            <label><input type="checkbox" checked={!!it.iconic} onChange={(e) => set(i, { iconic: e.target.checked })} /> Iconic</label>
          </div>
          <button type="button" className="danger-btn small" onClick={() => onChange(items.filter((_, n) => n !== i))}><Trash2 size={14} aria-hidden="true" /> Remove this item</button>
        </fieldset>
      ))}
    </Card>
  );
}

export default function DestinationEditor() {
  const { slug } = useParams();
  const isNew = !slug;
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(isNew ? blank() : null);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState(null);

  useEffect(() => {
    if (isNew) return undefined;
    let live = true;
    adminApi.destination(slug).then((r) => live && setForm(fromServer(r.destination))).catch((e) => live && setLoadError(e));
    return () => { live = false; };
  }, [slug, isNew]);

  if (loadError) return <ErrorState error={loadError} onRetry={() => navigate(0)} />;
  if (!form) return <Skeleton rows={8} />;
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setList = (key, i, v) => set({ [key]: form[key].map((x, n) => (n === i ? v : x)) });

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setProblem(null);
    try {
      const body = toServer(form);
      const res = isNew ? await adminApi.createDestination(body) : await adminApi.updateDestination(slug, body);
      await loadDestinations().catch(() => {});
      toast.success(isNew ? "Destination created." : "Changes saved. The public site now shows them.");
      if (isNew) navigate(`/admin/destinations/${res.destination.slug}`, { replace: true });
    } catch (err) {
      setProblem({ message: errorMessage(err, "Could not save the destination."), fields: err.fields });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    setSaving(false);
  }

  return (
    <form onSubmit={save} noValidate>
      <PageHeader title={isNew ? "Add destination" : `Edit ${form.name}`} subtitle="Wording here is shown to travellers. Keep it factual; do not add prices or availability."
        actions={<><Link to="/admin/destinations" className="secondary-btn small"><ArrowLeft size={14} aria-hidden="true" /> Back</Link> <button type="submit" className="primary-btn small" disabled={saving}><Save size={14} aria-hidden="true" /> {saving ? "Saving…" : "Save"}</button></>} />
      {problem && (
        <div className="ad-alert" role="alert">
          <strong>{problem.message}</strong>
          {problem.fields && <ul>{Object.entries(problem.fields).map(([k, v]) => <li key={k}><code>{k}</code>: {Array.isArray(v) ? v.join(" ") : String(v)}</li>)}</ul>}
        </div>
      )}
      <Card title="Basics">
        <div className="ad-form-grid">
          <Field label="Name"><input value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={80} required /></Field>
          <Field label="URL name" hint={isNew ? "Lowercase letters, numbers, dashes. Cannot be changed later." : "Cannot be changed, so existing links keep working."}>
            <input value={form.slug} onChange={(e) => set({ slug: e.target.value })} disabled={!isNew} maxLength={60} required />
          </Field>
          <Field label="Province"><input value={form.province} onChange={(e) => set({ province: e.target.value })} maxLength={60} required /></Field>
          <Field label="Landscape"><select value={form.region} onChange={(e) => set({ region: e.target.value })}>{REGION_TYPES.map((r) => <option key={r}>{r}</option>)}</select></Field>
          <Field label="Airport code" hint="3 letters, or blank"><input value={form.airport} onChange={(e) => set({ airport: e.target.value })} maxLength={3} /></Field>
          <Field label="Wikipedia article title" hint="Used to load the cover photo"><input value={form.wiki} onChange={(e) => set({ wiki: e.target.value })} /></Field>
          <Field label="Cover image URL (optional)" hint="Overrides the Wikipedia photo. Use only images you have the right to use." wide><input value={form.image} onChange={(e) => set({ image: e.target.value })} placeholder="https://" /></Field>
        </div>
        {form.image && <div className="ad-preview"><SmartImage src={form.image} alt={`Preview of ${form.name || "destination"}`} /></div>}
        <div className="ad-checks" role="group" aria-label="Categories">
          {INTERESTS.map((c) => <label key={c.id}><input type="checkbox" checked={form.categories.includes(c.id)} onChange={() => set({ categories: form.categories.includes(c.id) ? form.categories.filter((x) => x !== c.id) : [...form.categories, c.id] })} /> {c.label}</label>)}
        </div>
      </Card>
      <Card title="Description">
        <div className="ad-form-grid">
          <Field label="Tagline" wide><input value={form.tagline} onChange={(e) => set({ tagline: e.target.value })} maxLength={200} /></Field>
          <Field label="Short description" wide><textarea rows={2} value={form.short} onChange={(e) => set({ short: e.target.value })} maxLength={400} /></Field>
          <Field label="Best time to visit" wide><input value={form.bestTime} onChange={(e) => set({ bestTime: e.target.value })} maxLength={400} /></Field>
          <Field label="Getting there" wide><textarea rows={2} value={form.getThere} onChange={(e) => set({ getThere: e.target.value })} maxLength={600} /></Field>
        </div>
        <h3 className="ad-h3">Overview paragraphs</h3>
        {form.overview.map((p, i) => (
          <div key={i} className="ad-row"><textarea aria-label={`Paragraph ${i + 1}`} rows={3} value={p} onChange={(e) => setList("overview", i, e.target.value)} maxLength={2000} />
            {form.overview.length > 1 && <button type="button" className="secondary-btn small" aria-label={`Remove paragraph ${i + 1}`} onClick={() => set({ overview: form.overview.filter((_, n) => n !== i) })}><Trash2 size={14} aria-hidden="true" /></button>}</div>
        ))}
        {form.overview.length < 6 && <button type="button" className="secondary-btn small" onClick={() => set({ overview: [...form.overview, ""] })}><Plus size={14} aria-hidden="true" /> Add paragraph</button>}
        <h3 className="ad-h3">Travel tips</h3>
        {form.tips.map((t, i) => (
          <div key={i} className="ad-row"><input aria-label={`Tip ${i + 1}`} value={t} onChange={(e) => setList("tips", i, e.target.value)} maxLength={300} />
            <button type="button" className="secondary-btn small" aria-label={`Remove tip ${i + 1}`} onClick={() => set({ tips: form.tips.filter((_, n) => n !== i) })}><Trash2 size={14} aria-hidden="true" /></button></div>
        ))}
        {form.tips.length < 10 && <button type="button" className="secondary-btn small" onClick={() => set({ tips: [...form.tips, ""] })}><Plus size={14} aria-hidden="true" /> Add tip</button>}
      </Card>
      <ItemEditor title="Attractions" items={form.attractions} onChange={(attractions) => set({ attractions })} />
      <ItemEditor title="Activities" items={form.activities} onChange={(activities) => set({ activities })} />
      <div className="ad-savebar"><button type="submit" className="primary-btn" disabled={saving}><Save size={16} aria-hidden="true" /> {saving ? "Saving…" : "Save destination"}</button></div>
    </form>
  );
}
