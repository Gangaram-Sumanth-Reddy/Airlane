export const vehicleCategories = [
  {
    id: "sedan",
    name: "Sedan",
    passengers: 4,
    luggage: 3,
    summary: "For one to four passengers with standard luggage.",
    suitableFor: "Individuals and couples",
    image: "/images/sedan.jpg",
    imageAlt: "Example of a four-door sedan. The assigned vehicle is confirmed after the request is reviewed.",
  },
  {
    id: "suv",
    name: "SUV",
    passengers: 6,
    luggage: 5,
    summary: "More seats and luggage space for families or small groups.",
    suitableFor: "Families and small groups",
    image: "/images/suv.jpg",
    imageAlt: "Example of an SUV. The assigned vehicle is confirmed after the request is reviewed.",
  },
  {
    id: "premium",
    name: "Premium",
    passengers: 4,
    luggage: 3,
    summary: "A quieter cabin option for executive or business travel.",
    suitableFor: "Executive and business travel",
    image: "/images/premium.jpg",
    imageAlt: "Example of a premium sedan. The assigned vehicle is confirmed after the request is reviewed.",
  },
] as const;

export type VehicleId = (typeof vehicleCategories)[number]["id"];

export function getVehicle(id: string) {
  return vehicleCategories.find((vehicle) => vehicle.id === id);
}
