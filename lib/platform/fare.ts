export type FareRules = {
  rateId?: string;
  starts_on?: string;
  ends_on?: string;
  included_km?: number;
  extra_km?: number;
  extra_stop?: number;
  minimum?: number;
  windows?: { from: string; to: string; base: number; rule: FareRules }[];
  promotion?: {
    name: string;
    code: string;
    type: "Fixed" | "Percentage";
    value: number;
    maximum: number | null;
    starts: string;
    ends: string;
    limit: number | null;
    used?: number;
  };
  airport_charge?: number;
  night_charge?: number;
  waiting_charge?: number;
  discount?: number;
  route_fares?: Record<string, number>;
};
export type ServiceRoute = {
  id: string;
  airport: string;
  location: string;
  city: string;
  distance_km: number;
  travel_minutes: number;
};
type Trip = {
  airport: string;
  pickup: string;
  drop: string;
  tripType: string;
  time: string;
  waitingBlocks?: number;
  date?: string;
  coupon?: string;
  stops?: string[];
};

export function fareBreakdown(
  base: number,
  rules: FareRules | undefined,
  routes: ServiceRoute[] | undefined,
  trip: Trip,
) {
  const window = rules?.windows?.find(
    (w) => trip.date && w.from <= trip.date && w.to >= trip.date,
  );
  if (window) {
    base = window.base;
    rules = window.rule;
  }
  const address = (trip.tripType === "Airport Pickup" ? trip.drop : trip.pickup)
    .trim()
    .toLowerCase();
  const route = routes?.find(
    (r) => r.airport === trip.airport && r.location.toLowerCase() === address,
  );
  const hour = trip.time ? Number(trip.time.slice(0, 2)) : 12;
  const baseFare = (route && rules?.route_fares?.[route.id]) ?? base;
  const airport = rules?.airport_charge || 0;
  const night = hour >= 22 || hour < 6 ? rules?.night_charge || 0 : 0;
  const waitingMinutes = (trip.waitingBlocks || 0) * 15;
  const waiting = (waitingMinutes / 15) * (rules?.waiting_charge || 0);
  const distance = route
    ? Math.round(
        Math.max(0, route.distance_km - (rules?.included_km || 0)) *
          (rules?.extra_km || 0),
      )
    : 0;
  const extraStops = (trip.stops?.length || 0) * (rules?.extra_stop || 0);
  const subtotal = Math.max(
    rules?.minimum || 0,
    baseFare + airport + night + waiting + distance + extraStops,
  );
  const automatic = Math.min(subtotal, rules?.discount || 0);
  const promotion = rules?.promotion;
  const eligible =
    promotion &&
    trip.coupon?.trim().toUpperCase() === promotion.code &&
    !!trip.date &&
    trip.date >= promotion.starts &&
    trip.date <= promotion.ends &&
    (promotion.limit === null || (promotion.used || 0) < promotion.limit);
  const couponDiscount = eligible
    ? Math.min(
        subtotal - automatic,
        promotion.maximum ?? subtotal,
        promotion.type === "Fixed"
          ? promotion.value
          : Math.round(((subtotal - automatic) * promotion.value) / 100),
      )
    : 0;
  const discount = automatic + couponDiscount;
  return {
    baseFare,
    airport,
    night,
    waiting,
    waitingMinutes,
    discount,
    ...(distance ? { distance } : {}),
    ...(extraStops ? { extraStops, stops: trip.stops } : {}),
    ...(rules?.rateId ? { rateId: rules.rateId } : {}),
    ...(eligible ? { coupon: promotion.code, couponDiscount } : {}),
    total: subtotal - discount,
  };
}
export function estimateFare(
  base: number,
  rules: FareRules | undefined,
  routes: ServiceRoute[] | undefined,
  trip: Trip,
) {
  return fareBreakdown(base, rules, routes, trip).total;
}
