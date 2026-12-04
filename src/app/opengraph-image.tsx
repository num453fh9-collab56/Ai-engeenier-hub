import { LogoMark } from "@/components/logo";
import { ImageResponse } from "next/og";

export const alt = "AI Agent Testing Tool — AI Engineering Hub";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "60px 80px",
          background: "linear-gradient(135deg, #0c1712 0%, #224936 55%, #0c1712 100%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 28 }}>
          <LogoMark size={72} ink="#a8e9c2" deep="#153527" />
          <div
            style={{
              fontSize: 30,
              fontWeight: 700,
              color: "#ffffff",
              letterSpacing: "-0.01em",
            }}
          >
            AI Engineering Hub
          </div>
        </div>
        <div
          style={{
            fontSize: 76,
            fontWeight: 700,
            color: "#f8fafc",
            lineHeight: 1.1,
            letterSpacing: "-0.03em",
            display: "flex",
            flexWrap: "wrap",
          }}
        >
          AI Agent&nbsp;<span style={{ color: "#a8e9c2" }}>Testing Tool</span>
        </div>
        <div style={{ fontSize: 28, color: "#c1d2c7", marginTop: 24, maxWidth: 900 }}>
          Run sample scenarios, compare agent versions, and export test results.
        </div>
      </div>
    ),
    { ...size },
  );
}
