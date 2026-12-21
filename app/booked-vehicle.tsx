import Image from "next/image";
import { vehicleDetails, vehicleSlug, type Vehicle } from "@/lib/vehicle-details";
import ride from "./saved-ride.module.css";

type VehicleBooking = {
  vehicle: string;
  vehicleDetails?: string;
  vehicleRegistration?: string;
};

export function BookedVehicle({ booking }: { booking: VehicleBooking }) {
  const category = booking.vehicle.trim();
  const vehicle = Object.hasOwn(vehicleDetails, category) ? category as Vehicle : undefined;
  return <div className={ride.vehicle} role="group" aria-label="Vehicle">
    {vehicle && <Image src={`/images/vehicles/${vehicleSlug[vehicle]}.png`} alt="" width={640} height={327} sizes="112px"/>}
    <div>
      <strong>{category || "Vehicle"}</strong>
      {vehicle && <p>{vehicleDetails[vehicle].seats} seats · {vehicleDetails[vehicle].bags} bags</p>}
      {booking.vehicleDetails && <p>{booking.vehicleDetails}</p>}
      {booking.vehicleRegistration && <p>{booking.vehicleRegistration}</p>}
    </div>
  </div>;
}
