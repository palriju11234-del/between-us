import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Between Us — Two phones. One connection. Zero boredom.";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  const svgPath = path.join(
    process.cwd(),
    "public/illustration/between-us-hero-couple.svg",
  );
  const svgBase64 = fs.readFileSync(svgPath).toString("base64");
  const svgDataUri = `data:image/svg+xml;base64,${svgBase64}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "64px 76px",
          backgroundColor: "#160305",
          backgroundImage:
            "radial-gradient(circle at 75% 50%, rgba(121, 11, 19, 0.72) 0%, rgba(22, 3, 5, 0) 65%)",
          color: "#FFF0DC",
          fontFamily: "Georgia, serif",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            maxWidth: "560px",
          }}
        >
          <div
            style={{
              fontSize: 18,
              letterSpacing: "0.26em",
              textTransform: "uppercase",
              color: "#E8C594",
              fontFamily: "sans-serif",
              marginBottom: 24,
            }}
          >
            TWO PHONES · ONE CONNECTION
          </div>
          <div
            style={{
              fontSize: 92,
              lineHeight: 0.96,
              fontWeight: 300,
              color: "#FFF0DC",
            }}
          >
            Between
          </div>
          <div
            style={{
              fontSize: 92,
              lineHeight: 0.96,
              fontStyle: "italic",
              fontWeight: 300,
              color: "#FFF0DC",
              marginBottom: 28,
            }}
          >
            Us.
          </div>
          <div
            style={{
              fontSize: 24,
              lineHeight: 1.4,
              color: "rgba(255, 240, 220, 0.76)",
              fontFamily: "sans-serif",
              fontWeight: 300,
            }}
          >
            Private real-time games for two. Zero boredom.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 440,
            height: 480,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={svgDataUri}
            alt="Between Us couple illustration"
            width={420}
            height={420}
            style={{ objectFit: "contain" }}
          />
        </div>
      </div>
    ),
    { ...size },
  );
}
