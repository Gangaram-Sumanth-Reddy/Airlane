export const bookingStatuses = [
  "REQUEST_RECEIVED",
  "UNDER_REVIEW",
  "CONFIRMED",
  "DRIVER_ASSIGNED",
  "DRIVER_ACCEPTED",
  "PICKED_UP",
  "COMPLETED",
  "CANCELLED",
] as const;

export type BookingStatus = (typeof bookingStatuses)[number];

const transitions: Record<BookingStatus, readonly BookingStatus[]> = {
  REQUEST_RECEIVED: ["UNDER_REVIEW", "CANCELLED"],
  UNDER_REVIEW: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["DRIVER_ASSIGNED", "CANCELLED"],
  DRIVER_ASSIGNED: ["DRIVER_ACCEPTED", "CANCELLED"],
  DRIVER_ACCEPTED: ["PICKED_UP", "CANCELLED"],
  PICKED_UP: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return transitions[from].includes(to);
}

export function assertTransition(from: BookingStatus, to: BookingStatus): void {
  if (!canTransition(from, to)) {
    throw new Error(`Cannot move a booking from ${from} to ${to}.`);
  }
}

export const statusLabels: Record<BookingStatus, string> = {
  REQUEST_RECEIVED: "Request received",
  UNDER_REVIEW: "Under review",
  CONFIRMED: "Confirmed",
  DRIVER_ASSIGNED: "Driver assigned",
  DRIVER_ACCEPTED: "Driver accepted",
  PICKED_UP: "Picked up",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
