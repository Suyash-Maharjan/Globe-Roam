import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Bed, Bus, Copy, ExternalLink, Info, Plane, ShieldAlert } from "lucide-react";
import {
  AIRPORTS,
  BUS_PLACES,
  HOTEL_PLACES,
  busLinks,
  flightLinks,
  hotelLinks,
  resolveAirport,
} from "../data/booking";
import { getDestination } from "../data/destinations";
import { todayISO } from "../lib/text";

const TABS = [
  { id: "flights", label: "Flights", icon: Plane },
  { id: "buses", label: "Buses", icon: Bus },
  { id: "hotels", label: "Hotels", icon: Bed },
];

function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  const pad = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function Booking() {
  const [params] = useSearchParams();
  const startTab = TABS.some((t) => t.id === params.get("tab")) ? params.get("tab") : "flights";
  const preset = getDestination(params.get("to"));
  const [tab, setTab] = useState(startTab);

  return (
    <main className="booking-page">
      <section className="destination-hero">
        <p className="eyebrow">TRAVEL &amp; STAYS</p>
        <h1>Find Your Way <span>Around Nepal.</span></h1>
        <p>
          Search flights, buses and hotels. Globe Roam will fill in your details and send you to a
          booking provider to compare options and book.
        </p>
      </section>

      <section className="booking-wrap">
        <div className="booking-disclaimer" role="note">
          <ShieldAlert size={20} aria-hidden="true" />
          <p>
            <strong>Globe Roam does not sell tickets or take payments.</strong> We do not show
            prices, seat availability or confirmations. When you continue, you leave Globe Roam and
            finish any booking on the provider&apos;s own website.
          </p>
        </div>

        <div className="booking-tabs" role="tablist" aria-label="Booking type">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              id={`tab-${id}`}
              role="tab"
              type="button"
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              className={tab === id ? "active" : ""}
              onClick={() => setTab(id)}
            >
              <Icon size={18} aria-hidden="true" /> {label}
            </button>
          ))}
        </div>

        <div className="booking-card" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === "flights" && <FlightForm preset={preset} />}
          {tab === "buses" && <BusForm preset={preset} />}
          {tab === "hotels" && <HotelForm preset={preset} />}
        </div>

        <IntegrationNotes />
      </section>
    </main>
  );
}

function Field({ id, label, error, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && <p className="field-error" id={`${id}-err`} role="alert">{error}</p>}
    </div>
  );
}

function Providers({ title, links, summary }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="provider-box" aria-live="polite">
      <h3>{title}</h3>
      <p className="provider-summary">{summary}</p>
      <ul className="provider-list">
        {links.map((l) => (
          <li key={l.name}>
            <div>
              <strong>{l.name}</strong>
              <span>{l.note}</span>
              <small>Opens {l.host} in a new tab. You will leave Globe Roam.</small>
            </div>
            <a href={l.url} target="_blank" rel="noopener noreferrer" className="provider-btn">
              Continue to {l.name} <ExternalLink size={15} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
      <button type="button" className="link-btn copy-btn" onClick={copy}>
        <Copy size={14} aria-hidden="true" /> {copied ? "Copied" : "Copy search details"}
      </button>
    </div>
  );
}

function FlightForm({ preset }) {
  const [form, setForm] = useState({ from: "Kathmandu (KTM)", to: preset?.airport ? AIRPORTS.find((a) => a.code === preset.airport)?.label || "" : "", date: "", pax: 1 });
  const [errors, setErrors] = useState({});
  const [out, setOut] = useState(null);
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setOut(null); };

  function submit(e) {
    e.preventDefault();
    const from = resolveAirport(form.from);
    const to = resolveAirport(form.to);
    const err = {};
    if (!from) err.from = "Choose an airport or enter a 3-letter airport code.";
    if (!to) err.to = "Choose an airport or enter a 3-letter airport code.";
    if (from && to && from.code === to.code) err.to = "Departure and destination must be different.";
    if (!form.date) err.date = "Choose a departure date.";
    else if (form.date < todayISO()) err.date = "Departure date cannot be in the past.";
    const pax = Number(form.pax);
    if (!Number.isInteger(pax) || pax < 1 || pax > 9) err.pax = "Enter 1 to 9 passengers.";
    setErrors(err);
    if (Object.keys(err).length) return setOut(null);
    setOut({
      links: flightLinks({ from: from.code, to: to.code, date: form.date, pax }),
      summary: `One-way flight: ${from.label} to ${to.label}, ${form.date}, ${pax} passenger${pax > 1 ? "s" : ""}`,
    });
  }

  return (
    <form onSubmit={submit} noValidate className="booking-form">
      <Field id="f-from" label="Departure city or airport" error={errors.from}>
        <input id="f-from" list="airports" value={form.from} onChange={set("from")} placeholder="e.g. Delhi (DEL)" aria-describedby={errors.from ? "f-from-err" : undefined} />
      </Field>
      <Field id="f-to" label="Destination" error={errors.to}>
        <input id="f-to" list="airports" value={form.to} onChange={set("to")} placeholder="e.g. Pokhara (PKR)" aria-describedby={errors.to ? "f-to-err" : undefined} />
      </Field>
      <datalist id="airports">{AIRPORTS.map((a) => <option key={a.code} value={a.label} />)}</datalist>
      <Field id="f-date" label="Departure date" error={errors.date}>
        <input id="f-date" type="date" min={todayISO()} value={form.date} onChange={set("date")} />
      </Field>
      <Field id="f-pax" label="Passengers" error={errors.pax}>
        <input id="f-pax" type="number" min="1" max="9" value={form.pax} onChange={set("pax")} />
      </Field>
      <button type="submit" className="primary-btn booking-submit"><Plane size={17} aria-hidden="true" /> Find flights</button>
      {out && <Providers title="Continue your flight search" links={out.links} summary={out.summary} />}
    </form>
  );
}

function BusForm({ preset }) {
  const [form, setForm] = useState({ from: "Kathmandu", to: preset ? preset.name : "", date: "", pax: 1 });
  const [errors, setErrors] = useState({});
  const [out, setOut] = useState(null);
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setOut(null); };

  function submit(e) {
    e.preventDefault();
    const err = {};
    if (!form.from.trim()) err.from = "Enter a departure location.";
    if (!form.to.trim()) err.to = "Enter a destination.";
    if (form.from.trim() && form.from.trim().toLowerCase() === form.to.trim().toLowerCase()) err.to = "Departure and destination must be different.";
    if (!form.date) err.date = "Choose a travel date.";
    else if (form.date < todayISO()) err.date = "Travel date cannot be in the past.";
    const pax = Number(form.pax);
    if (!Number.isInteger(pax) || pax < 1 || pax > 20) err.pax = "Enter 1 to 20 passengers.";
    setErrors(err);
    if (Object.keys(err).length) return setOut(null);
    setOut({
      links: busLinks(),
      summary: `Bus: ${form.from.trim()} to ${form.to.trim()}, ${form.date}, ${pax} passenger${pax > 1 ? "s" : ""}`,
    });
  }

  return (
    <form onSubmit={submit} noValidate className="booking-form">
      <Field id="b-from" label="Departure location" error={errors.from}>
        <input id="b-from" list="bus-places" value={form.from} onChange={set("from")} placeholder="e.g. Kathmandu" />
      </Field>
      <Field id="b-to" label="Destination" error={errors.to}>
        <input id="b-to" list="bus-places" value={form.to} onChange={set("to")} placeholder="e.g. Pokhara" />
      </Field>
      <datalist id="bus-places">{BUS_PLACES.map((p) => <option key={p} value={p} />)}</datalist>
      <Field id="b-date" label="Travel date" error={errors.date}>
        <input id="b-date" type="date" min={todayISO()} value={form.date} onChange={set("date")} />
      </Field>
      <Field id="b-pax" label="Passengers" error={errors.pax}>
        <input id="b-pax" type="number" min="1" max="20" value={form.pax} onChange={set("pax")} />
      </Field>
      <button type="submit" className="primary-btn booking-submit"><Bus size={17} aria-hidden="true" /> Find buses</button>
      {out && (
        <>
          <Providers title="Continue your bus search" links={out.links} summary={out.summary} />
          <p className="fine-print">
            These sites do not accept pre-filled searches from Globe Roam, so you will need to enter
            your route and date again. Many long-distance buses also sell tickets at bus parks, and
            routes and timetables change, so confirm with the operator.
          </p>
        </>
      )}
    </form>
  );
}

function HotelForm({ preset }) {
  const [form, setForm] = useState({ place: preset ? preset.name : "", checkIn: "", checkOut: "", guests: 2, rooms: 1 });
  const [errors, setErrors] = useState({});
  const [out, setOut] = useState(null);
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setOut(null); };

  function submit(e) {
    e.preventDefault();
    const err = {};
    if (!form.place.trim()) err.place = "Enter a destination.";
    if (!form.checkIn) err.checkIn = "Choose a check-in date.";
    else if (form.checkIn < todayISO()) err.checkIn = "Check-in cannot be in the past.";
    if (!form.checkOut) err.checkOut = "Choose a check-out date.";
    else if (form.checkIn && form.checkOut <= form.checkIn) err.checkOut = "Check-out must be after check-in.";
    const guests = Number(form.guests);
    const rooms = Number(form.rooms);
    if (!Number.isInteger(guests) || guests < 1 || guests > 30) err.guests = "Enter 1 to 30 guests.";
    if (!Number.isInteger(rooms) || rooms < 1 || rooms > 10) err.rooms = "Enter 1 to 10 rooms.";
    else if (Number.isInteger(guests) && rooms > guests) err.rooms = "Rooms cannot be more than guests.";
    setErrors(err);
    if (Object.keys(err).length) return setOut(null);
    setOut({
      links: hotelLinks({ place: form.place.trim(), checkIn: form.checkIn, checkOut: form.checkOut, guests, rooms }),
      summary: `Hotel: ${form.place.trim()}, ${form.checkIn} to ${form.checkOut}, ${guests} guest${guests > 1 ? "s" : ""}, ${rooms} room${rooms > 1 ? "s" : ""}`,
    });
  }

  return (
    <form onSubmit={submit} noValidate className="booking-form">
      <Field id="h-place" label="Destination" error={errors.place}>
        <input id="h-place" list="hotel-places" value={form.place} onChange={set("place")} placeholder="e.g. Pokhara" />
      </Field>
      <datalist id="hotel-places">{HOTEL_PLACES.map((p) => <option key={p} value={p} />)}</datalist>
      <Field id="h-in" label="Check-in" error={errors.checkIn}>
        <input id="h-in" type="date" min={todayISO()} value={form.checkIn} onChange={(e) => { const v = e.target.value; setForm({ ...form, checkIn: v, checkOut: form.checkOut && form.checkOut <= v ? addDays(v, 1) : form.checkOut }); setOut(null); }} />
      </Field>
      <Field id="h-out" label="Check-out" error={errors.checkOut}>
        <input id="h-out" type="date" min={form.checkIn || todayISO()} value={form.checkOut} onChange={set("checkOut")} />
      </Field>
      <Field id="h-guests" label="Guests" error={errors.guests}>
        <input id="h-guests" type="number" min="1" max="30" value={form.guests} onChange={set("guests")} />
      </Field>
      <Field id="h-rooms" label="Rooms" error={errors.rooms}>
        <input id="h-rooms" type="number" min="1" max="10" value={form.rooms} onChange={set("rooms")} />
      </Field>
      <button type="submit" className="primary-btn booking-submit"><Bed size={17} aria-hidden="true" /> Find hotels</button>
      {out && <Providers title="Continue your hotel search" links={out.links} summary={out.summary} />}
    </form>
  );
}

function IntegrationNotes() {
  return (
    <details className="integration-notes">
      <summary><Info size={16} aria-hidden="true" /> What it would take to book inside Globe Roam</summary>
      <p>
        This site is a front-end project with no server, so it cannot hold booking credentials or
        take payments safely. To offer real in-app booking you would need:
      </p>
      <ul>
        <li><strong>A backend service</strong> that keeps API keys secret, calls provider APIs and stores bookings.</li>
        <li><strong>Flights:</strong> access to a flight-search or booking API (for example a GDS or aggregator API) under a commercial agreement, plus ticketing rules and customer support.</li>
        <li><strong>Buses:</strong> an agreement with bus operators or a ticketing platform. There is no single public API for Nepal&apos;s buses.</li>
        <li><strong>Hotels:</strong> an affiliate or partner API (for example from a hotel marketplace) or direct contracts with properties.</li>
        <li><strong>Payments:</strong> a PCI-compliant payment gateway (international cards and/or local wallets), webhooks and refund handling. Card details should never touch this front end.</li>
        <li><strong>Accounts and email:</strong> real authentication, booking records and confirmation emails.</li>
      </ul>
    </details>
  );
}
