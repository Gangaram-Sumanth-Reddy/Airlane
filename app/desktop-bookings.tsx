import type { ReactNode } from "react";
import { CalendarDays, CircleCheck, CircleX, Plane, Plus, Search } from "lucide-react";
import styles from "./desktop-bookings.module.css";

const filters = [
  { key: "upcoming", label: "Upcoming", icon: CalendarDays, description: "Your next airport ride will appear here once you book." },
  { key: "completed", label: "Completed", icon: CircleCheck, description: "After a ride is complete, you can find its details here." },
  { key: "cancelled", label: "Cancelled", icon: CircleX, description: "Any rides you cancel will appear here." },
] as const;

export type BookingFilter = (typeof filters)[number]["key"];

type DesktopBookingsProps = {
  active: BookingFilter;
  counts: Record<BookingFilter, number>;
  onChange: (filter: BookingFilter) => void;
  onBook: () => void;
  onLookup: () => void;
  children: ReactNode;
  accountControl?:ReactNode;
};

export function DesktopBookings({ active, counts, onChange, onBook, onLookup, children,accountControl }: DesktopBookingsProps) {
  const filter = filters.find(item => item.key === active)!;
  const EmptyIcon = active === "upcoming" ? Plane : filter.icon;

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <h1>My Bookings</h1>
        <p>View and manage all your ride bookings in one place.</p>
      </header>
      <div className={styles.content}>{accountControl}
        <div className={styles.filters} role="group" aria-label="Booking status">
          {filters.map(({ key, label, icon: Icon }) => (
            <button key={key} type="button" aria-pressed={active === key} onClick={() => onChange(key)}>
              <Icon size={22} aria-hidden="true" />
              <span>{label} ({counts[key]})</span>
            </button>
          ))}
        </div>
        <section className={styles.panel} aria-label={filter.label + " bookings"}>
          {counts[active] > 0 ? (
            <div className={styles.cards}>{children}</div>
          ) : (
            <div className={styles.empty}>
              <div className={styles.illustration} aria-hidden="true">
                <EmptyIcon size={43} strokeWidth={1.65} />
              </div>
              <h2>No {active} bookings</h2>
              <p>{filter.description}</p>
              {active === "upcoming" && (
                <button type="button" className={styles.book} onClick={onBook}>
                  <Plus size={19} aria-hidden="true" /> Book a Ride
                </button>
              )}
            </div>
          )}
          <div className={styles.lookup}>
            <button type="button" onClick={onLookup}>
              <Search size={18} aria-hidden="true" /> Find a booking by Order ID
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
