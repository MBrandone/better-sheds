/** The app icon's waveform (see AppIcon.tsx), as an SVG: bar heights out of 1. */
const BARS = [0.3, 0.6, 1, 0.75, 0.45, 0.85, 0.35];

/** First load of a page: the app logo turning in the middle of the screen, with a message. */
export function PageLoader({ label }: { label: string }) {
  return (
    <div role="status" className="pointer-events-none fixed inset-0 flex flex-col items-center justify-center gap-3">
      <svg viewBox="0 0 100 100" aria-hidden="true" className="h-14 w-14 animate-spin rounded-2xl bg-night-900 [animation-duration:1.6s]">
        {BARS.map((height, i) => (
          <rect key={i} x={20.25 + i * 9} y={50 - 25 * height} width={5.5} height={50 * height} rx={2.75} fill="#f97316" />
        ))}
      </svg>
      <p className="text-sm text-night-400">{label}</p>
    </div>
  );
}
