import { ImageResponse } from "next/og";

export const alt = "Mirta Cosmética — Lencería de Autor & Skin Care Consciente";
export const size = {
  width: 1200,
  height: 630,
};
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
          padding: "64px 72px",
          background:
            "linear-gradient(135deg, #FFF9FB 0%, #FCE7F3 52%, #F4B8C8 100%)",
          color: "#111111",
          fontFamily: "Georgia, serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 22px",
              borderRadius: "999px",
              background: "#111111",
              color: "#F4B8C8",
              fontSize: 20,
              fontFamily: "sans-serif",
              letterSpacing: "3px",
              textTransform: "uppercase",
              fontWeight: 700,
            }}
          >
            Tienda Oficial · Argentina
          </div>
          <div
            style={{
              fontSize: 20,
              fontFamily: "sans-serif",
              color: "#6B6568",
              letterSpacing: "2px",
              textTransform: "uppercase",
              fontWeight: 600,
            }}
          >
            Empaque 100% Discreto
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              fontSize: 84,
              fontWeight: 700,
              letterSpacing: "4px",
              lineHeight: 1.05,
              color: "#111111",
            }}
          >
            MIRTA COSMÉTICA
          </div>
          <div
            style={{
              fontSize: 34,
              color: "#9D3F5A",
              fontStyle: "italic",
              lineHeight: 1.3,
            }}
          >
            Lencería de Autor &amp; Skin Care Consciente
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "2px solid rgba(17,17,17,0.12)",
            paddingTop: 28,
            fontFamily: "sans-serif",
            fontSize: 22,
            color: "#111111",
            fontWeight: 600,
          }}
        >
          <span>Envíos Correo Argentino</span>
          <span>•</span>
          <span>Mercado Pago &amp; 15% OFF Transferencia</span>
          <span>•</span>
          <span>@mirtacosmetica</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
