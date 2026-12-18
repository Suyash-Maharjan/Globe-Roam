import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, Info, Pencil, Send } from "lucide-react";
import { CATEGORIES } from "../data/articles";
import { destinations, getDestination } from "../data/destinations";
import { ACROSS_NEPAL } from "../lib/names";
import { LIMITS, createStory, updateStory, validateStory } from "../services/stories";
import ArticleBody from "../components/ArticleBody";
import { useWikiImages } from "../hooks/useWikiImages";
import { useAuth } from "../auth";
import { useToast } from "../toast";
import { errorMessage } from "../services/api";

const EMPTY = { title: "", destination: "", category: "", summary: "", content: "", coverImage: "" };

function toForm(story) {
  return {
    title: story.title,
    destination: story.destination,
    category: story.category,
    summary: story.summary,
    content: story.content,
    coverImage: story.coverImage || "",
  };
}

// Used for both "Share your story" (new) and editing an existing story (`existing`).
export default function WriteStory({ existing = null }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(existing ? toForm(existing) : EMPTY);
  const [errors, setErrors] = useState({});
  const [step, setStep] = useState("edit");
  const [submitError, setSubmitError] = useState("");
  const [busy, setBusy] = useState(false);

  const dest = getDestination(form.destination);
  const images = useWikiImages([
    dest
      ? { id: "cover", title: dest.wiki, query: `${dest.name} Nepal`, image: dest.image }
      : { id: "cover", title: "Nepal", query: "Nepal Himalaya" },
  ]);

  const set = (k) => (e) => {
    setForm({ ...form, [k]: e.target.value });
    if (errors[k]) setErrors({ ...errors, [k]: undefined });
  };

  function preview(e) {
    e.preventDefault();
    const found = validateStory(form);
    setErrors(found);
    if (Object.keys(found).length) {
      const first = Object.keys(found)[0];
      document.getElementById(`w-${first}`)?.focus();
      return;
    }
    setStep("preview");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function publish() {
    setBusy(true);
    setSubmitError("");
    try {
      const story = existing
        ? await updateStory(existing.id, form)
        : await createStory(form);
      if (story.status === "pending") {
        toast.success("Thanks! Your story was submitted and will appear on the blog once it is approved.");
        navigate("/profile#stories");
      } else {
        toast.success(existing ? "Story updated." : "Story published!");
        navigate(`/blog/${story.id}`);
      }
    } catch (err) {
      if (err.fields) {
        setErrors(err.fields);
        setStep("edit");
      } else {
        setSubmitError(errorMessage(err, "We could not save your story."));
      }
      setBusy(false);
    }
  }

  const previewStory = {
    ...form,
    title: form.title.trim(),
    summary: form.summary.trim(),
    content: form.content.trim(),
    authorName: user.name,
    createdAt: existing?.createdAt || new Date().toISOString(),
  };

  if (step === "preview") {
    return (
      <main className="article-page">
        <div className="preview-bar" role="status">
          <Eye size={16} aria-hidden="true" /> Preview: this is how your story will look. It is not
          published yet.
        </div>
        <ArticleBody story={previewStory} image={images.cover} preview />
        {submitError && <p className="field-error" role="alert">{submitError}</p>}
        <div className="article-footer">
          <button type="button" className="secondary-btn" onClick={() => setStep("edit")}>
            <Pencil size={16} aria-hidden="true" /> Back to editing
          </button>
          <button type="button" className="primary-btn" onClick={publish} disabled={busy}>
            <Send size={16} aria-hidden="true" /> {busy ? "Saving…" : existing ? "Save changes" : "Publish story"}
          </button>
        </div>
      </main>
    );
  }

  const count = (k) => form[k].trim().length;

  return (
    <main className="write-page">
      <section className="destination-hero">
        <p className="eyebrow">{existing ? "EDIT YOUR STORY" : "SHARE YOUR STORY"}</p>
        <h1>{existing ? <>Update your <span>story.</span></> : <>Write about your <span>Nepal journey.</span></>}</h1>
        <p>
          Posting as <strong>{user.name}</strong>. Your name and today&apos;s date are added
          automatically.
        </p>
      </section>

      <section className="write-wrap">
        <p className="notice">
          <Info size={16} aria-hidden="true" /> Your story is shared on Globe Roam under your name. New
          stories may be checked by our team before they appear publicly. You can edit or delete it any time from your profile. Text is
          shown exactly as typed; HTML and scripts are never run.
        </p>

        <form className="write-form" onSubmit={preview} noValidate>
          <div className="field">
            <label htmlFor="w-title">Blog title</label>
            <input id="w-title" value={form.title} onChange={set("title")} maxLength={LIMITS.title.max + 20} aria-invalid={!!errors.title} aria-describedby="w-title-hint" />
            <p className="field-hint" id="w-title-hint">{count("title")}/{LIMITS.title.max}</p>
            {errors.title && <p className="field-error" role="alert">{errors.title}</p>}
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="w-destination">Destination</label>
              <select id="w-destination" value={form.destination} onChange={set("destination")} aria-invalid={!!errors.destination}>
                <option value="">Select a destination</option>
                <option value={ACROSS_NEPAL}>Across Nepal (general)</option>
                {destinations.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
              </select>
              {errors.destination && <p className="field-error" role="alert">{errors.destination}</p>}
            </div>
            <div className="field">
              <label htmlFor="w-category">Category</label>
              <select id="w-category" value={form.category} onChange={set("category")} aria-invalid={!!errors.category}>
                <option value="">Select a category</option>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
              {errors.category && <p className="field-error" role="alert">{errors.category}</p>}
            </div>
          </div>

          <div className="field">
            <label htmlFor="w-summary">Short description</label>
            <textarea id="w-summary" rows={3} value={form.summary} onChange={set("summary")} aria-invalid={!!errors.summary} aria-describedby="w-summary-hint" />
            <p className="field-hint" id="w-summary-hint">{count("summary")}/{LIMITS.summary.max}. Shown on the story card.</p>
            {errors.summary && <p className="field-error" role="alert">{errors.summary}</p>}
          </div>

          <div className="field">
            <label htmlFor="w-content">Full article</label>
            <textarea id="w-content" rows={14} value={form.content} onChange={set("content")} aria-invalid={!!errors.content} aria-describedby="w-content-hint" />
            <p className="field-hint" id="w-content-hint">
              {count("content")} characters (minimum {LIMITS.content.min}). Leave a blank line between
              paragraphs. Start a line with &quot;## &quot; for a sub-heading.
            </p>
            {errors.content && <p className="field-error" role="alert">{errors.content}</p>}
          </div>

          <div className="field">
            <label htmlFor="w-coverImage">Cover image link <small>(optional)</small></label>
            <input id="w-coverImage" type="url" inputMode="url" placeholder="https://…" value={form.coverImage} onChange={set("coverImage")} aria-invalid={!!errors.coverImage} aria-describedby="w-cover-hint" />
            <p className="field-hint" id="w-cover-hint">Link to an image you have the right to use. If blank, a photo of the destination is used.</p>
            {errors.coverImage && <p className="field-error" role="alert">{errors.coverImage}</p>}
          </div>

          <div className="write-actions">
            <Link to={existing ? "/profile#stories" : "/blog"} className="secondary-btn">Cancel</Link>
            <button type="submit" className="primary-btn"><Eye size={17} aria-hidden="true" /> Preview story</button>
          </div>
        </form>
      </section>
    </main>
  );
}
