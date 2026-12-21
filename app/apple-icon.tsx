import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,#4150f7,#8b5cf6 55%,#f0567a)" }}>
        <div style={{ width: 128, height: 360, borderRadius: 999, border: "9px solid rgba(255,255,255,0.45)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: 76, height: 210, borderRadius: 999, border: "11px solid rgba(255,255,255,0.8)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 24, height: 24, borderRadius: 999, background: "#fff" }} />
          </div>
        </div>
      </div>
    ),
    size,
  );
}
