import { ImageResponse } from "next/og";
import { Logo } from "./logo";

export const alt = "Colador: el Advisor te dice si la puerta tiene cerradura. Colador prueba con la llave de otro.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const HOYOS = ["#52e08c", "#52e08c", "#52e08c", "#ff5a45", "#52e08c", "#ff5a45", "#52e08c", "#6e786b", "#ff5a45"];

export default function OpenGraph() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "#0f120e",
          backgroundImage: "radial-gradient(circle, #232a21 2px, transparent 2.5px)",
          backgroundSize: "22px 22px",
          color: "#e4ebe0",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <Logo size={72} />
          <span style={{ fontSize: 44, fontWeight: 700, letterSpacing: -1 }}>Colador</span>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 48 }}>
          <div style={{ display: "flex", fontSize: 58, fontWeight: 700, lineHeight: 1.08, maxWidth: 720, letterSpacing: -1.5 }}>
            El Advisor te dice si la puerta tiene cerradura. Colador prueba con la llave de otro.
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <div style={{ display: "flex", alignItems: "baseline" }}>
              <span style={{ fontSize: 190, fontWeight: 800, color: "#ff5a45", lineHeight: 1 }}>3</span>
              <span style={{ fontSize: 96, fontWeight: 800, color: "#8c9888" }}>/9</span>
            </div>
            <span style={{ fontSize: 30, color: "#8c9888" }}>pruebas en rojo</span>
            <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
              {HOYOS.map((c, i) => (
                <div key={i} style={{ width: 22, height: 22, borderRadius: 11, background: c }} />
              ))}
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
