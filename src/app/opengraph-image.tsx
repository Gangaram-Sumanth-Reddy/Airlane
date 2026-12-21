import { ImageResponse } from "next/og";

export const alt = "Airlane airport cabs in Bengaluru";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#FDFDFF",
          color: "#002A62",
          padding: "72px",
        }}
      >
        <div style={{ display: "flex", fontSize: 24, letterSpacing: 4, textTransform: "uppercase" }}>Bengaluru</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", width: 72, height: 12, background: "#FFBC00", marginBottom: 28 }} />
          <div style={{ display: "flex", fontSize: 92, lineHeight: 1 }}>Airlane</div>
          <div style={{ display: "flex", marginTop: 20, fontSize: 36 }}>Your airport ride, made simple.</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
