export const BOOKING_WINDOW_DAYS = 120;

export type KolkataClock = {
  date: string;
  minutes: number;
};

export function kolkataClock(now: Date): KolkataClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const part of parts) map[part.type] = part.value;

  return {
    date: `${map.year}-${map.month}-${map.day}`,
    minutes: Number(map.hour) * 60 + Number(map.minute),
  };
}

export function addCalendarDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  utc.setUTCDate(utc.getUTCDate() + days);
  return utc.toISOString().slice(0, 10);
}

export function isRealIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

export function parseClockTime(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function scheduleError(date: string, time: string, now = new Date()): string | null {
  if (!isRealIsoDate(date)) return "Enter a valid travel date.";
  const minutes = parseClockTime(time);
  if (minutes === null) return "Enter a valid pickup time.";

  const clock = kolkataClock(now);
  const latest = addCalendarDays(clock.date, BOOKING_WINDOW_DAYS);
  if (date < clock.date) return "Travel date cannot be in the past.";
  if (date > latest) return `Trips can be requested up to ${BOOKING_WINDOW_DAYS} days ahead.`;
  if (date === clock.date && minutes < clock.minutes) return "Pickup time has already passed today.";
  return null;
}

export function formatDisplayDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(utc);
}

export function formatDisplayTime(time: string): string {
  const minutes = parseClockTime(time);
  if (minutes === null) return time;
  const utc = new Date(Date.UTC(2020, 0, 1, Math.floor(minutes / 60), minutes % 60));
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h12",
    timeZone: "UTC",
  }).format(utc);
}
