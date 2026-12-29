/**
 * The Better Sheds logo: a waveform being played back, with a comment marker (the white pin,
 * like the ones on the recording waveform) where the playhead stands.
 * Bars left of the marker are "heard" (red), the rest still to come (blue-grey).
 *
 * Used by the page loader and the browser tab; the home-screen icon (AppIcon.tsx) adds the name.
 * Plain SVG with explicit attributes, so ImageResponse (app/icon.tsx) can render it to PNG too.
 */
const BARS = [0.25, 0.5, 0.8, 0.55, 1, 0.7, 0.4, 0.6, 0.3];
const HEARD = 5;
const BAR_WIDTH = 5;
const PITCH = 6.5;
const LEFT = 50 - (BARS.length * PITCH - (PITCH - BAR_WIDTH)) / 2;
const MIDLINE = 54;
const MAX_HEIGHT = 44;
const MARKER_X = LEFT + HEARD * PITCH - (PITCH - BAR_WIDTH) / 2;

/** Bounds of the waveform and its marker, for drawing them without the square around them. */
export const WAVEFORM_VIEWBOX = "19 15 62 66";

export function Logo({ size, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-hidden="true">
      <rect width="100" height="100" fill="url(#bs-logo-bg)" />
      {waveform()}
    </svg>
  );
}

/**
 * The gradients, bars and marker, for the inside of an <svg>.
 * A plain function, not a component: ImageResponse only walks real SVG elements.
 */
export function waveform() {
  return (
    <>
      <defs>
        <linearGradient id="bs-logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#132c38" />
          <stop offset="1" stopColor="#05141b" />
        </linearGradient>
        <linearGradient id="bs-logo-heard" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f5797d" />
          <stop offset="1" stopColor="#df3035" />
        </linearGradient>
      </defs>
      {BARS.map((height, i) => {
        const h = MAX_HEIGHT * height;
        return (
          <rect
            key={i}
            x={LEFT + i * PITCH}
            y={MIDLINE - h / 2}
            width={BAR_WIDTH}
            height={h}
            rx={BAR_WIDTH / 2}
            fill={i < HEARD ? "url(#bs-logo-heard)" : "#3e5b69"}
          />
        );
      })}
      <rect x={MARKER_X - 0.75} y={27} width={1.5} height={52} rx={0.75} fill="#eef4f7" />
      <circle cx={MARKER_X} cy={23} r={6} fill="#eef4f7" />
    </>
  );
}
