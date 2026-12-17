import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, ArrowRight, Bed, Info, Sparkles, Wallet } from "lucide-react";
import {
  BUDGETS,
  DURATIONS,
  INTERESTS,
  destinations,
  getDestination,
  labelForInterest,
  allItems,
} from "../data/destinations";
import { buildPlan, suggestDestinations } from "../lib/planner";
import SmartImage from "../components/SmartImage";
import { useWikiImages } from "../hooks/useWikiImages";

function Planner() {
  const [params] = useSearchParams();
  const initialDest = getDestination(params.get("dest")) ? params.get("dest") : "";

  const [destSlug, setDestSlug] = useState(initialDest);
  const [interests, setInterests] = useState([]);
  const [budget, setBudget] = useState(2);
  const [days, setDays] = useState(3);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [activeDay, setActiveDay] = useState(0);
  const resultsRef = useRef(null);

  function toggleInterest(id) {
    setInterests((cur) => (cur.includes(id) ? cur.filter((i) => i !== id) : [...cur, id]));
    setError("");
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (interests.length === 0) {
      setError("Pick at least one interest so we can tailor the suggestions.");
      return;
    }
    setError("");
    setActiveDay(0);
    const input = { interests, budget, days, destSlug };
    if (!destSlug) {
      setResult({ input, suggestions: suggestDestinations(interests, budget) });
    } else {
      const destination = getDestination(destSlug);
      setResult({ input, destination, plan: buildPlan({ destination, interests, budget, days }) });
    }
    setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  function planDestination(slug) {
    setDestSlug(slug);
    const destination = getDestination(slug);
    setActiveDay(0);
    setResult({
      input: { interests, budget, days, destSlug: slug },
      destination,
      plan: buildPlan({ destination, interests, budget, days }),
    });
  }

  return (
    <main className="planner-page">
      <section className="destination-hero">
        <p className="eyebrow">TRIP PLANNER</p>
        <h1>Plan Your <span>Nepal Journey.</span></h1>
        <p>
          Tell us where you want to go, what you enjoy and how long you have. We will suggest
          places and activities and sketch a simple itinerary.
        </p>
      </section>

      <section className="planner-wrap">
        <form className="planner-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="plan-dest">Destination</label>
            <select id="plan-dest" value={destSlug} onChange={(e) => setDestSlug(e.target.value)}>
              <option value="">Not sure yet. Help me choose</option>
              {destinations.map((d) => (
                <option key={d.slug} value={d.slug}>{d.name}</option>
              ))}
            </select>
          </div>

          <fieldset className="field">
            <legend>Interests <small>(choose one or more)</small></legend>
            <div className="chip-picker">
              {INTERESTS.map((i) => (
                <button
                  key={i.id}
                  type="button"
                  className={interests.includes(i.id) ? "active" : ""}
                  aria-pressed={interests.includes(i.id)}
                  onClick={() => toggleInterest(i.id)}
                >
                  {i.label}
                </button>
              ))}
            </div>
            {error && <p className="field-error" role="alert">{error}</p>}
          </fieldset>

          <fieldset className="field">
            <legend>Approximate budget</legend>
            <div className="budget-picker">
              {BUDGETS.map((b) => (
                <label key={b.id} className={budget === b.id ? "active" : ""}>
                  <input
                    type="radio"
                    name="budget"
                    value={b.id}
                    checked={budget === b.id}
                    onChange={() => setBudget(b.id)}
                  />
                  <strong>{b.label}</strong>
                  <span>{b.hint}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="plan-days">Trip length</label>
            <select id="plan-days" value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {DURATIONS.map((d) => (
                <option key={d} value={d}>{d} {d === 1 ? "day" : "days"}</option>
              ))}
            </select>
          </div>

          <button type="submit" className="primary-btn planner-submit">
            <Sparkles size={18} aria-hidden="true" /> Recommend my trip
          </button>
        </form>

        <p className="fine-print planner-note">
          <Info size={14} aria-hidden="true" /> Suggestions are hand-picked editorial recommendations
          matched to your interests. They are not based on live popularity or booking data.
        </p>
      </section>

      <div ref={resultsRef} className="planner-results-anchor">
        {result?.suggestions && (
          <Suggestions result={result} onPick={planDestination} />
        )}
        {result?.plan && (
          <Results
            result={result}
            activeDay={activeDay}
            setActiveDay={setActiveDay}
          />
        )}
      </div>
    </main>
  );
}

function Suggestions({ result, onPick }) {
  const { suggestions } = result;
  return (
    <section className="results-section">
      <div className="section-head">
        <p className="eyebrow">WHERE TO GO</p>
        <h2>Destinations that <span>match</span></h2>
      </div>
      {suggestions.length === 0 ? (
        <p className="destination-empty">No close matches. Try selecting different interests.</p>
      ) : (
        <div className="suggest-grid">
          {suggestions.map(({ dest, matched }) => (
            <article className="suggest-card" key={dest.slug}>
              <h3>{dest.name}</h3>
              <p>{dest.short}</p>
              {matched.length > 0 && (
                <div className="chip-row">
                  {matched.map((m) => <span className="chip" key={m}>{labelForInterest(m)}</span>)}
                </div>
              )}
              <button type="button" className="destination-link link-btn" onClick={() => onPick(dest.slug)}>
                Build a {result.input.days}-day plan <ArrowRight size={16} aria-hidden="true" />
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function Results({ result, activeDay, setActiveDay }) {
  const { destination, plan, input } = result;
  const requests = allItems(destination).map((i) => ({
    id: i.id,
    title: i.wiki,
    query: i.query || `${i.name} ${destination.name} Nepal`,
    image: i.image,
  }));
  const images = useWikiImages(requests);
  const budget = BUDGETS.find((b) => b.id === input.budget);
  const day = plan.itinerary[Math.min(activeDay, plan.itinerary.length - 1)];

  return (
    <section className="results-section">
      <div className="section-head">
        <p className="eyebrow">YOUR SUGGESTED ITINERARY</p>
        <h2>
          {input.days} {input.days === 1 ? "day" : "days"} in <span>{destination.name}</span>
        </h2>
        <p className="results-summary">
          <Wallet size={14} aria-hidden="true" /> {budget.label} budget ·{" "}
          {input.interests.map(labelForInterest).join(", ")}
        </p>
      </div>

      {plan.totalPlaced === 0 && (
        <p className="notice" role="status">
          <AlertCircle size={16} aria-hidden="true" /> We could not fit anything matching those
          choices into {input.days} {input.days === 1 ? "day" : "days"}. Try a longer trip or
          different interests.
        </p>
      )}

      {plan.needsMoreDays.length > 0 && (
        <p className="notice" role="status">
          <Info size={16} aria-hidden="true" /> Longer options match your interests but need more
          time:{" "}
          {plan.needsMoreDays.map((i) => `${i.name} (${i.visit.toLowerCase()})`).join("; ")}.
        </p>
      )}

      {plan.itinerary.length > 0 && (
        <div className="itinerary">
          <div className="day-tabs" role="tablist" aria-label="Itinerary days">
            {plan.itinerary.map((d, i) => (
              <button
                key={d.day}
                role="tab"
                type="button"
                aria-selected={i === activeDay}
                className={i === activeDay ? "active" : ""}
                onClick={() => setActiveDay(i)}
              >
                {d.span > 1 ? `Days 1–${d.span}` : `Day ${d.day}`}
              </button>
            ))}
          </div>

          <div className="day-panel" role="tabpanel">
            {day.items.length === 0 ? (
              <p className="destination-empty">
                Free day: rest, explore at your own pace or add something from the list below.
              </p>
            ) : (
              day.items.map((it) => (
                <article className="stop" key={it.id}>
                  <div className="stop-time">{it.label}</div>
                  <div className="stop-image">
                    <SmartImage src={images[it.id]} alt={it.name} />
                  </div>
                  <div className="stop-body">
                    <h3>{it.name}</h3>
                    <p>{it.desc}</p>
                    <div className="chip-row">
                      {it.matched.length > 0 ? (
                        it.matched.map((m) => <span className="chip chip-match" key={m}>{labelForInterest(m)}</span>)
                      ) : (
                        <span className="chip">Local highlight</span>
                      )}
                      <span className="chip">{it.visit}</span>
                      {it.overBudget && <span className="chip chip-warn">May stretch your budget</span>}
                    </div>
                    <p className="stop-tip">{it.tip}</p>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      )}

      {plan.extras.length > 0 && (
        <div className="extras">
          <h3>Also worth considering</h3>
          <ul>
            {plan.extras.map((i) => (
              <li key={i.id}><strong>{i.name}</strong>: {i.desc}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="detail-actions results-actions">
        <Link to={`/destinations/${destination.slug}`} className="secondary-btn">
          View {destination.name} guide
        </Link>
        <Link to={`/book?tab=hotels&to=${destination.slug}`} className="primary-btn">
          <Bed size={17} aria-hidden="true" /> Find transport &amp; stays
        </Link>
      </div>
      <p className="fine-print">
        Itineraries are a starting point. Confirm opening hours, permits, weather and transport
        before you go. Budget tiers are broad editorial guides, not quoted prices.
      </p>
    </section>
  );
}

export default Planner;
