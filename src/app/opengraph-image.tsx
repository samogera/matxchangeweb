import { ImageResponse } from "next/og";

export const alt = "MatXchange: every kilo, traced from the collector to the recycler";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OG() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72,
        background: "linear-gradient(135deg, #f4f3f2 0%, #ffffff 55%, #f7ece2 100%)", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ display: "flex", width: 64, height: 64, borderRadius: 16, background: "#323033", color: "#fff", fontSize: 34, fontWeight: 800, alignItems: "center", justifyContent: "center" }}>M<span style={{ color: "#c77a35" }}>X</span></div>
          <div style={{ fontSize: 40, fontWeight: 800, color: "#232125" }}>MatXchange</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 76, fontWeight: 800, color: "#232125", lineHeight: 1.05, letterSpacing: -2 }}>Every kilo, traced.</div>
          <div style={{ fontSize: 34, color: "#58555b" }}>Weigh, pay by mobile money, track trucks live and issue EPR credits.</div>
        </div>
        <div style={{ display: "flex", gap: 14 }}>
          {["Yards", "Collectors", "Recyclers", "Producers", "Regulators"].map((t) => (
            <div key={t} style={{ display: "flex", padding: "10px 22px", borderRadius: 999, background: "#fff", border: "2px solid #e6e2df", fontSize: 24, color: "#5a2c05" }}>{t}</div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
