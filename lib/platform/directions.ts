export function directionsUrl(pickup: string, drop: string) {
  return (
    "https://www.google.com/maps/dir/?" +
    new URLSearchParams({
      api: "1",
      origin: pickup,
      destination: drop,
      travelmode: "driving",
    })
  );
}
