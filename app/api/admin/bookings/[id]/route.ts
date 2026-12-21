import { after } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/admin-auth";
import { adminUpdateSchema } from "@/lib/booking-schema";
import { getBooking } from "@/lib/booking-store";
import { input, failure } from "@/lib/platform/http";
import { transaction, requireValue } from "@/lib/platform/db";
import { changeDispatch } from "@/lib/platform/dispatch";
import { deliver } from "@/lib/platform/email";
const schema = adminUpdateSchema.extend({
  revision: z.number().int().positive().optional(),
  reason: z.string().trim().max(500).default(""),
});
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await authorize("dispatch"),
      { id } = await params,
      v = schema.parse(await input(req));
    const command = await transaction(async (tx) => {
      const [b] = await tx.rows(
        "SELECT revision,status,driver_name,driver_phone,vehicle_registration FROM bookings WHERE id=?",
        [id],
      );
      requireValue(b, "Booking not found.", 404);
      const common = {
        booking: id,
        revision: v.revision ?? Number(b.revision),
        reason: v.reason,
      };
      if (v.status === "Cancelled") return { ...common, action: "cancel" };
      if (v.status === "In progress") return { ...common, action: "start" };
      if (v.status === "Completed") return { ...common, action: "complete" };
      if (
        v.status === "Confirmed" ||
        (v.driverName === "" &&
          v.driverPhone === "" &&
          v.vehicleRegistration === "")
      )
        return { ...common, action: "release" };
      const [driver] = await tx.rows(
        "SELECT id FROM drivers WHERE name=? AND phone=?",
        [v.driverName ?? b.driver_name, v.driverPhone ?? b.driver_phone],
      );
      const [vehicle] = await tx.rows(
        "SELECT id FROM vehicles WHERE registration=?",
        [
          String(v.vehicleRegistration ?? b.vehicle_registration ?? "")
            .toUpperCase()
            .replace(/\s/g, ""),
        ],
      );
      requireValue(
        driver && vehicle,
        "Choose a registered driver and vehicle in dispatch.",
        422,
      );
      return {
        ...common,
        action: "assign",
        driver: driver.id,
        vehicle: vehicle.id,
      };
    });
    await authorize("dispatch", ["release","cancel"].includes(command.action) ? "delete" : "edit");
    await changeDispatch(actor, command);

    after(() => deliver(3).then(() => {}));
    return Response.json({ booking: await getBooking(id) });
  } catch (e) {
    return failure(e);
  }
}
