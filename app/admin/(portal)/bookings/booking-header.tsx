"use client";

import { useState, type ReactNode } from "react";
import { Download } from "lucide-react";
import { OverviewHeader } from "../../overview-header";
import { queryString, type BookingFilters } from "@/lib/operations-filters";
import s from "./bookings.module.css";

export function BookingHeader({ filters, metrics }: {
  filters: BookingFilters;
  metrics: ReactNode;
}) {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  async function exportRows() {
    setError("");
    setExporting(true);
    try {
      const result = await fetch("/api/admin/bookings/export" + queryString({ ...filters, page: 1 }));
      if (!result.ok) throw new Error((await result.json()).error || "Could not export these bookings.");
      const url = URL.createObjectURL(await result.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = "airlane-bookings.csv";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export these bookings.");
    } finally {
      setExporting(false);
    }
  }

  return <>
    <OverviewHeader title="Booking Management" description="Manage all passenger bookings and trip details." metrics={metrics}>
      <button className={s.export} disabled={exporting} onClick={exportRows}><Download size={16}/>{exporting ? "Exporting…" : "Export"}</button>
    </OverviewHeader>
    {error && <p className={s.error} role="alert">{error}</p>}
  </>;
}
