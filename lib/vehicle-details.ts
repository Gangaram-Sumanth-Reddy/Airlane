import type { vehicleTypes } from "./booking-schema";

export type Vehicle = (typeof vehicleTypes)[number];

export const vehicleSlug: Record<Vehicle, string> = {
  Hatchback: "hatchback", Sedan: "sedan", SUV: "suv", "Tempo Traveller": "tempo-traveller",
};

export const vehicleDetails = {
  Hatchback: { title: "Hatchback", description: "Compact & convenient", seats: 3, bags: 2 },
  Sedan: { title: "Sedan", description: "Comfortable & efficient", seats: 4, bags: 2 },
  SUV: { title: "SUV", description: "Spacious & versatile", seats: 6, bags: 4 },
  "Tempo Traveller": { title: "Tempo Traveller", description: "Ideal for groups", seats: 12, bags: 8 },
} satisfies Record<Vehicle, { title: string; description: string; seats: number; bags: number }>;
