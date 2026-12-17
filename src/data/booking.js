// External booking providers.
//
// Globe Roam has no booking backend, no booking API credentials and no payment
// processing. These helpers build search links to third-party sites; the user
// completes any booking on the provider's own website.
//
// Provider URLs are kept here so they can be reviewed and edited in one place.
// Deep-link formats follow each provider's public search URL conventions but
// providers can change them, so re-check them before launch.

export const AIRPORTS = [
  { code: "KTM", label: "Kathmandu (KTM)", domestic: true },
  { code: "PKR", label: "Pokhara (PKR)", domestic: true },
  { code: "BWA", label: "Bhairahawa / Lumbini (BWA)", domestic: true },
  { code: "BHR", label: "Bharatpur / Chitwan (BHR)", domestic: true },
  { code: "BIR", label: "Biratnagar (BIR)", domestic: true },
  { code: "BDP", label: "Bhadrapur / Ilam (BDP)", domestic: true },
  { code: "JKR", label: "Janakpur (JKR)", domestic: true },
  { code: "KEP", label: "Nepalgunj (KEP)", domestic: true },
  { code: "LUA", label: "Lukla (LUA)", domestic: true },
  { code: "JMO", label: "Jomsom (JMO)", domestic: true },
  { code: "DEL", label: "Delhi (DEL)" },
  { code: "BOM", label: "Mumbai (BOM)" },
  { code: "CCU", label: "Kolkata (CCU)" },
  { code: "DXB", label: "Dubai (DXB)" },
  { code: "DOH", label: "Doha (DOH)" },
  { code: "IST", label: "Istanbul (IST)" },
  { code: "BKK", label: "Bangkok (BKK)" },
  { code: "KUL", label: "Kuala Lumpur (KUL)" },
  { code: "SIN", label: "Singapore (SIN)" },
  { code: "HKG", label: "Hong Kong (HKG)" },
  { code: "LHR", label: "London (LHR)" },
  { code: "JFK", label: "New York (JFK)" },
  { code: "YYZ", label: "Toronto (YYZ)" },
  { code: "SYD", label: "Sydney (SYD)" },
];

export const BUS_PLACES = [
  "Kathmandu", "Pokhara", "Chitwan (Sauraha)", "Bharatpur", "Lumbini (Bhairahawa)",
  "Butwal", "Bandipur (Dumre)", "Janakpur", "Biratnagar", "Birgunj", "Ilam",
  "Nepalgunj", "Bardiya (Thakurdwara)", "Dhunche", "Dharan", "Besisahar",
];

export const HOTEL_PLACES = [
  "Kathmandu", "Patan", "Bhaktapur", "Pokhara", "Chitwan (Sauraha)", "Lumbini",
  "Jomsom", "Namche Bazaar", "Bandipur", "Ilam", "Janakpur", "Bardiya", "Nagarkot",
];

export function resolveAirport(input) {
  const text = input.trim();
  if (!text) return null;
  const direct = AIRPORTS.find(
    (a) => a.code.toLowerCase() === text.toLowerCase() || a.label.toLowerCase() === text.toLowerCase()
  );
  if (direct) return direct;
  const city = AIRPORTS.find((a) => a.label.toLowerCase().startsWith(text.toLowerCase()));
  if (city) return city;
  if (/^[A-Za-z]{3}$/.test(text)) return { code: text.toUpperCase(), label: text.toUpperCase() };
  return null;
}

const enc = encodeURIComponent;

export function flightLinks({ from, to, date, pax }) {
  const yymmdd = date.replaceAll("-", "").slice(2);
  const links = [
    {
      name: "Skyscanner",
      host: "skyscanner.com",
      url: `https://www.skyscanner.com/transport/flights/${from.toLowerCase()}/${to.toLowerCase()}/${yymmdd}/?adults=${pax}`,
      note: "Compare airlines and fares for your route and date.",
    },
    {
      name: "KAYAK",
      host: "kayak.com",
      url: `https://www.kayak.com/flights/${from}-${to}/${date}/${pax}adults`,
      note: "Another flight search with your details filled in.",
    },
  ];
  const domestic =
    AIRPORTS.find((a) => a.code === from)?.domestic && AIRPORTS.find((a) => a.code === to)?.domestic;
  if (domestic) {
    links.push(
      { name: "Buddha Air", host: "buddhaair.com", url: "https://www.buddhaair.com", note: "Airline website. You will need to re-enter your details.", official: true },
      { name: "Yeti Airlines", host: "yetiairlines.com", url: "https://www.yetiairlines.com", note: "Airline website. You will need to re-enter your details.", official: true },
      { name: "Nepal Airlines", host: "nepalairlines.com.np", url: "https://www.nepalairlines.com.np", note: "National carrier website. You will need to re-enter your details.", official: true }
    );
  }
  return links;
}

export function busLinks() {
  return [
    {
      name: "BusSewa",
      host: "bussewa.com",
      url: "https://www.bussewa.com",
      note: "Online bus ticket platform. You will need to re-enter your route and date.",
      official: true,
    },
    {
      name: "Greenline",
      host: "greenline.com.np",
      url: "https://www.greenline.com.np",
      note: "Tourist bus operator on popular routes. You will need to re-enter your details.",
      official: true,
    },
  ];
}

export function hotelLinks({ place, checkIn, checkOut, guests, rooms }) {
  const dest = /nepal/i.test(place) ? place : `${place}, Nepal`;
  return [
    {
      name: "Booking.com",
      host: "booking.com",
      url: `https://www.booking.com/searchresults.html?ss=${enc(dest)}&checkin=${checkIn}&checkout=${checkOut}&group_adults=${guests}&no_rooms=${rooms}&group_children=0`,
      note: "Hotels and guesthouses for your dates and group size.",
    },
    {
      name: "Expedia",
      host: "expedia.com",
      url: `https://www.expedia.com/Hotel-Search?destination=${enc(dest)}&startDate=${checkIn}&endDate=${checkOut}&adults=${guests}&rooms=${rooms}`,
      note: "Another hotel search with your details filled in.",
    },
  ];
}
