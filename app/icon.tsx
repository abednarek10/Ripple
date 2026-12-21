import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,#4150f7,#8b5cf6 55%,#f0567a)" }}>
        <div style={{ width: 360, height: 360, borderRadius: 999, border: "26px solid rgba(255,255,255,0.45)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: 210, height: 210, borderRadius: 999, border: "30px solid rgba(255,255,255,0.8)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 70, height: 70, borderRadius: 999, background: "#fff" }} />
          </div>
        </div>
      </div>
    ),
    size,
  );
}
