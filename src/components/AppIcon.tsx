import { ImageResponse } from "next/og";
import { WAVEFORM_VIEWBOX, waveform } from "@/components/Logo";

/**
 * The home-screen icon: the logo's waveform above the app's name, on Final Girl's night blue.
 * Full-bleed square on purpose: iOS rounds the corners itself and Android crops it to its own
 * shape, so everything stays inside the centre circle of radius 40 % (the maskable safe zone).
 */
export async function appIconResponse(size: number) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: size * 0.03,
          background: "linear-gradient(135deg, #132c38, #05141b)",
          fontFamily: "Geist",
          fontWeight: 800,
          fontSize: size * 0.14,
          lineHeight: 1,
          letterSpacing: -size * 0.004,
        }}
      >
        <svg viewBox={WAVEFORM_VIEWBOX} width={size * 0.26} height={size * 0.26 * (66 / 62)}>
          {waveform()}
        </svg>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <span style={{ color: "#eef4f7" }}>Better</span>
          <span style={{ color: "#f0484d" }}>Sheds</span>
        </div>
      </div>
    ),
    { width: size, height: size, fonts: [{ name: "Geist", data: await geistExtraBold(), weight: 800 }] },
  );
}

/**
 * Geist ExtraBold, cut down to the letters of the name. Without a user agent Google Fonts serves
 * TrueType, which ImageResponse can read (it can't read woff2).
 */
async function geistExtraBold() {
  const css = await (await fetch("https://fonts.googleapis.com/css2?family=Geist:wght@800&text=BetterShds")).text();
  const url = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
  if (!url) throw new Error("Could not find the Geist font file in Google Fonts' CSS");
  return (await fetch(url)).arrayBuffer();
}
