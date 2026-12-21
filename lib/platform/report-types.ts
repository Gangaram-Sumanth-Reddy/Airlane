export const reportTypes = {
  bookings: {
    label: "Bookings",
    columns: ["date", "status", "vehicle", "rides", "quoted_inr"],
  },
  revenue: {
    label: "Revenue estimates",
    columns: ["date", "vehicle", "rides", "quoted_inr","average_fare"],
  },
  trips: {
    label: "Trips",
    columns: ["date", "trip_type", "status", "rides", "quoted_inr"],
  },
  cancellations: {
    label: "Cancellations",
    columns: ["date", "trip_type", "rides", "quoted_inr"],
  },
  drivers: {
    label: "Driver performance",
    columns: [
      "driver_id",
      "name",
      "assignments",
      "rides",
      "completed_trips",
      "open_assignments",
    ],
  },
  vehicles: {
    label: "Vehicle utilization",
    columns: [
      "vehicle_id",
      "registration",
      "assignments",
      "rides",
      "completed_trips",
      "open_assignments",
    ],
  },
  passengers: {
    label: "Passengers",
    columns: ["passenger_id", "name", "rides", "quoted_inr"],
  },
  routes: {
    label: "Route performance",
    columns: ["pickup", "drop_location", "rides", "quoted_inr","average_fare"],
  },
};
export type ReportKind = keyof typeof reportTypes;
