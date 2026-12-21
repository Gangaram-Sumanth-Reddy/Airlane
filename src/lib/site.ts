import { FARE_NOTE } from "./booking/constants";
import { toWhatsappDigits } from "./booking/phone";
import { vehicleCategories } from "./booking/vehicles";

function readPublic(name: string, fallback: string) {
  const value = process.env[name]?.trim();
  return value ? value : fallback;
}

const phoneDisplay = readPublic("NEXT_PUBLIC_SUPPORT_PHONE", "8074241025");
const whatsappDigits = toWhatsappDigits(phoneDisplay);

export const site = {
  name: "Airlane",
  tagline: "Simple Airport Transfers for a Smoother Journey.",
  city: "Bengaluru",
  description:
    "Book airport cabs in Bengaluru with Airlane. Choose your vehicle, submit your trip details, and receive booking confirmation from our team.",
  phoneDisplay,
  phoneTel: whatsappDigits ? `+${whatsappDigits}` : "",
  whatsapp: whatsappDigits,
  email: readPublic("NEXT_PUBLIC_SUPPORT_EMAIL", "hello@airlane.in"),
  address: "Bengaluru, Karnataka, India",
  siteUrl: readPublic("NEXT_PUBLIC_SITE_URL", "http://localhost:3000").replace(/\/$/, ""),
  airportName: "Kempegowda International Airport",
  airportShort: "Bengaluru Airport",
  fareNote: FARE_NOTE,
  terminalCharge:
    "For an airport pickup, a terminal-entry QR charge of ₹60 is charged so the driver can enter the pickup area. Toll and parking are separate. The trip fare is confirmed separately by the team.",
  policyUpdated: "27 October 2026",
  copyrightYear: 2026,
  bookingWindowDays: 120,
} as const;

export const vehicles = vehicleCategories;

export const navigation = [
  { href: "/", label: "Book Ride" },
  { href: "/book/status", label: "Bookings" },
  { href: "/contact", label: "Support" },
  { href: "/about", label: "Airlane" },
] as const;

export const locationSuggestions = [
  site.airportName,
  "Whitefield",
  "Electronic City",
  "Koramangala",
  "Indiranagar",
  "Bengaluru city",
  "Mysuru",
] as const;

export const serviceRoutes = [
  {
    to: "Whitefield",
    summary: "Airport pickup or drop for Whitefield.",
  },
  {
    to: "Electronic City",
    summary: "Airport pickup or drop for Electronic City.",
  },
  {
    to: "Koramangala",
    summary: "Airport pickup or drop for Koramangala.",
  },
  {
    to: "Indiranagar",
    summary: "Airport pickup or drop for Indiranagar.",
  },
  {
    to: "Bengaluru city",
    summary: "Add the exact locality when you request the cab.",
  },
  {
    to: "Mysuru",
    summary: "Outstation request. The team confirms whether the trip can be arranged.",
  },
] as const;

export function routeHref(trip: "airport_pickup" | "airport_drop", place: string) {
  const params = new URLSearchParams({
    trip,
    pickup: trip === "airport_pickup" ? site.airportName : place,
    dropoff: trip === "airport_pickup" ? place : site.airportName,
  });
  return `/book?${params.toString()}`;
}

export const whatsappMessage = "Hello Airlane, I would like assistance with my airport booking.";

export function whatsappHref(message = whatsappMessage) {
  return `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message)}`;
}

export const homeFaqs = [
  {
    question: "How do I book an airport cab?",
    answer:
      "Enter the pickup, drop, date, and time, choose a vehicle category, and submit your details. Airlane reviews the request and contacts you to confirm the fare and availability.",
  },
  {
    question: "Do I need to create an account?",
    answer: "No. A booking request does not need an account, password, or app.",
  },
  {
    question: "How will my driver be assigned?",
    answer:
      "The operations team reviews the request and assigns a driver manually. This website does not show live vehicle availability or assign a driver automatically.",
  },
  {
    question: "How will I receive driver details?",
    answer:
      "After the team confirms the trip, they contact you by phone or WhatsApp with the driver details. Those details are not included in the first request confirmation.",
  },
  {
    question: "What happens if my flight is delayed?",
    answer:
      "Contact Airlane with your booking ID and the updated time. The website does not track flights automatically. A published waiting-time policy has not been set.",
  },
  {
    question: "Can I book a cab in advance?",
    answer: `Yes. You can request a trip up to ${site.bookingWindowDays} days ahead. The team still needs to confirm it.`,
  },
  {
    question: "How is the fare decided?",
    answer:
      "Fare will be confirmed after reviewing your request. The website does not calculate a final price. Airport pickups can also include a ₹60 terminal-entry QR charge, with toll and parking charged separately.",
  },
] as const;

export const airportFaqs = [
  {
    question: "How do I book an airport cab?",
    answer: "Use Book a Cab, or start from a route on this page. The request is confirmed only after the team contacts you.",
  },
  {
    question: "Can I book in advance?",
    answer: `Yes, up to ${site.bookingWindowDays} days before travel. Choose the date and pickup time in the booking form.`,
  },
  {
    question: "What happens if my flight is delayed?",
    answer:
      "Call or WhatsApp the team with your booking ID. Share the new landing or departure time. Automatic flight tracking is not part of this service.",
  },
  {
    question: "Where will I meet my driver?",
    answer:
      "The meeting point is shared after the booking is confirmed. A fixed terminal meeting point has not been published on this website.",
  },
  {
    question: "How will I receive driver details?",
    answer: "By phone or WhatsApp, after confirmation. Keep your booking ID ready.",
  },
  {
    question: "Can I book a return airport transfer?",
    answer: "Yes. Choose Round trip, or submit an airport drop and an airport pickup as two requests if the timings differ.",
  },
  {
    question: "What vehicles are available?",
    answer: "Sedan, SUV, and Premium. These are categories, not a promise that a particular model is free at that moment.",
  },
  {
    question: "Can I travel with extra luggage?",
    answer:
      "Enter the bag count and mark oversized luggage if needed. If the count is above a category’s listed capacity, choose another category or contact the team.",
  },
] as const;

export const corporateFaqs = [
  {
    question: "Can companies make bookings for employees?",
    answer: "Yes. Send a corporate enquiry with the company name, contact person, and trip requirement. The team confirms what can be arranged.",
  },
  {
    question: "Can we book multiple airport transfers?",
    answer: "Yes. Describe the number of passengers and trips in the enquiry. Each trip is still confirmed individually.",
  },
  {
    question: "Can we make advance bookings?",
    answer: "Yes. Share the travel dates you already know. Availability is confirmed by the team, not held automatically.",
  },
  {
    question: "Can we arrange transportation for visiting clients?",
    answer: "Yes. Include the pickup, airport, and passenger count so the team can review the request.",
  },
  {
    question: "Can we request specific vehicle types?",
    answer: "You can request Sedan, SUV, or Premium. The assigned vehicle is confirmed when a driver is available.",
  },
  {
    question: "Can we arrange recurring airport transfers?",
    answer:
      "You can ask for a recurring requirement. Airlane has not published a corporate account or contract product, so the team will say whether they can take it on.",
  },
] as const;

export const steps = [
  { number: "01", title: "Trip details", text: "Choose pickup, drop, date, and time." },
  { number: "02", title: "Passengers and bags", text: "Add adults, children, and luggage." },
  { number: "03", title: "Choose a cab", text: "Sedan, SUV, or Premium. Fare will be confirmed after reviewing your request." },
  { number: "04", title: "Request the cab", text: "The team confirms availability and the fare. This is not an instant booking." },
] as const;

export const homeHighlights = [
  { title: "Airport pickups and drops", text: "Kempegowda International Airport, both ways." },
  { title: "Multiple vehicle options", text: "Sedan, SUV, and Premium, chosen for seats and bags." },
  { title: "Reliable rides", text: "A person reviews the request before a driver is assigned." },
] as const;

export const benefits = [
  {
    title: "Airport-focused service",
    text: "Pickup and drop requests are built around Kempegowda International Airport.",
  },
  {
    title: "Driver coordination",
    text: "A person on the Airlane team reviews the request and assigns a driver.",
  },
  {
    title: "Three vehicle categories",
    text: "Sedan, SUV, or Premium, chosen for passengers and luggage.",
  },
  {
    title: "Direct support",
    text: "Phone and WhatsApp are the way to reach the team about a booking.",
  },
  {
    title: "No account",
    text: "You can request a cab without creating a login or installing an app.",
  },
] as const;
