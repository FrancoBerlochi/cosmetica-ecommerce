import { ImageResponse } from "next/og";

export const size = {
  width: 32,
  height: 32,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#111111",
          color: "#F4B8C8",
          borderRadius: 8,
          fontSize: 20,
          fontFamily: "Georgia, serif",
          fontWeight: 700,
        }}
      >
        M
      </div>
    ),
    { ...size }
  );
}
