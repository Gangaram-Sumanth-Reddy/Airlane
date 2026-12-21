import { queryString, readFilters, type BookingFilters, type QueryParams } from "./operations-filters";

export const dispatchViews = {
  board: "Dispatch Operations", all: "All transfers", upcoming: "Upcoming Assignments",
  active: "Active Trips", drivers: "Available Drivers", assignments: "Total Assignments",
  activity: "Recent Activity", assign: "Assign Driver", reassign: "Reassign Driver", release: "Cancel Assignment",
} as const;
export type DispatchView = keyof typeof dispatchViews;
export type DispatchFilters = BookingFilters & { driver: string };

export function readDispatchQuery(query: QueryParams) {
  const filters = { ...readFilters(query), driver: typeof query.driver === "string" ? query.driver.slice(0, 80) : "" };
  let view: DispatchView = "board";
  if (typeof query.view === "string" && Object.hasOwn(dispatchViews, query.view)) view = query.view as DispatchView;
  else if (query.queue === "pickups") {
    view = "upcoming";
    filters.trip = "Airport Pickup";
  } else if (query.q || query.status || query.page) view = "all";
  return { view, filters };
}

export function dispatchUrl(filters: DispatchFilters, view: DispatchView, page = 1, id?: string) {
  const { driver, ...booking } = filters;
  const params = new URLSearchParams(queryString({ ...booking, page }));
  if (driver) params.set("driver", driver);
  params.set("view", view);
  if (id) params.set("id", id);
  return "/admin/dispatch?" + params;
}
