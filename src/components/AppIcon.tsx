/**
 * The home-screen icon: an orange waveform on the app's dark background.
 * Rendered to PNG by ImageResponse (app/icon.tsx, app/apple-icon.tsx), so styles are inline.
 * The bars stay in the middle 60 %, so Android can crop it to any shape (maskable).
 */
const BARS = [0.3, 0.6, 1, 0.75, 0.45, 0.85, 0.35];

export function AppIcon({ size }: { size: number }) {
  const barWidth = Math.round(size * 0.055);
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: Math.round(size * 0.035),
        background: "#09090b",
      }}
    >
      {BARS.map((height, i) => (
        <div
          key={i}
          style={{
            width: barWidth,
            height: Math.round(size * 0.5 * height),
            borderRadius: barWidth,
            background: "#f97316",
          }}
        />
      ))}
    </div>
  );
}
