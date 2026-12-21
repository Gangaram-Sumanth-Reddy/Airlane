"use client";

import { useState } from "react";
import {
  fareBreakdown,
  type FareRules,
  type ServiceRoute,
} from "@/lib/platform/fare";
import { sections } from "@/lib/platform/module-sections";
import { Panel } from "./operations-ui";
import s from "./operations.module.css";

type Props = {
  section: string;
  rates: Record<string, number>;
  rules: Record<string, FareRules>;
  routes: ServiceRoute[];
};
const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function FareView({ section, rates, rules, routes }: Props) {
  const [category, setCategory] = useState(Object.keys(rates)[0]);
  const [routeId, setRouteId] = useState("");
  const [time, setTime] = useState("12:00");
  const [blocks, setBlocks] = useState(0);
  const [coupon,setCoupon]=useState(""),[date,setDate]=useState(new Date().toISOString().slice(0,10));
  const route = routes.find((r) => r.id === routeId);
  const active = rules[category]?.windows?.find(w=>w.from<=date && w.to>=date)?.rule || rules[category] || {};
  const fare = fareBreakdown(rates[category], rules[category], routes, {
    tripType: "Airport Pickup",
    airport: route?.airport || "",
    pickup: "",
    drop: route?.location || "",
    time,
    waitingBlocks: blocks,coupon,date,
  });
  const details: [string, number][] = [];
  if (["base", "airport", "estimate"].includes(section))
    details.push(["Base fare", fare.baseFare]);
  if (["airport", "charges", "estimate"].includes(section))
    details.push(["Airport surcharge", fare.airport]);
  if (["charges", "waiting", "estimate"].includes(section)) {
    details.push([
      "Night surcharge (22:00–06:00 IST)",
      section === "estimate" ? fare.night : active.night_charge || 0,
    ]);
    details.push([
      section === "estimate" ? "Prebooked waiting" : "Waiting per 15 minutes",
      section === "estimate" ? fare.waiting : active.waiting_charge || 0,
    ]);
  }
  if (["discounts", "estimate"].includes(section))
    details.push([
      "Promotional discount",
      section === "estimate" ? fare.discount : active.discount || 0,
    ]);
  if (section === "routes" || section === "estimate")
    details.push([
      section === "routes" ? "Route base fare" : "Estimated total",
      section === "routes" ? fare.baseFare : fare.total,
    ]);
  return (
    <Panel title={sections.pricing![section]}>
      <div className={s.workForm}>
        <div className={s.formGrid}>
          <label>
            Vehicle category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {Object.keys(rates).map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          {section==="estimate" && !active.promotion && <label>Travel date<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>}
          {active.promotion && (section==="discounts"||section==="estimate") && <><label>Travel date<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>Preview coupon<input value={coupon} placeholder={active.promotion.code} onChange={e=>setCoupon(e.target.value)}/></label><p>{active.promotion.name} · {active.promotion.starts} – {active.promotion.ends} · {active.promotion.used||0} used</p></>}
          {["routes", "estimate"].includes(section) && (
            <label>
              Airport route
              <select
                value={routeId}
                onChange={(e) => setRouteId(e.target.value)}
              >
                <option value="">Standard vehicle fare</option>
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.airport} · {r.location}
                  </option>
                ))}
              </select>
            </label>
          )}
          {section === "estimate" && (
            <>
              <label>
                Pickup time (IST)
                <input
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                />
              </label>
              <label>
                Prebooked waiting
                <select
                  value={blocks}
                  onChange={(e) => setBlocks(Number(e.target.value))}
                >
                  {Array.from({ length: 13 }, (_, i) => (
                    <option key={i} value={i}>
                      {15 * i} minutes
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
        </div>
      </div>
      <dl className={s.fields} aria-live="polite">
        {details.map(([label, amount]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{inr.format(amount)}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
