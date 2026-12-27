import type { Instrument } from "@/lib/instruments";
import { instrumentLabel } from "@/lib/instruments";

/** Line drawings on a 32×32 grid, drawn with the current text color. */

const drums = (
  <>
    <ellipse cx="16" cy="13" rx="11" ry="3.5" />
    <path d="M5 13v8a11 3.5 0 0 0 22 0v-8" />
    <path d="M10 16v7.8M16 16.5v8M22 16v7.8" />
    <path d="M13 11.5 7 4M19 11.5l6-7.5" />
  </>
);

const guitar = (
  <g transform="rotate(45 16 16) translate(16 16) scale(0.88) translate(-16 -16.5)">
    <path d="M12.47 18.04A5 5 0 1 1 19.53 18.04A6.5 6.5 0 1 1 12.47 18.04Z" />
    <path d="M15 9.6V3.8M17 9.6V3.8" />
    <rect x="14" y="0.8" width="4" height="3" rx="1" />
    <circle cx="16" cy="21" r="2" />
    <path d="M13.5 26.5h5" />
  </g>
);

const bass = (
  <g transform="rotate(45 16 16) translate(16 16) scale(0.88) translate(-16 -15.5)">
    <path d="M15.2 18C14.2 16 12.8 13 11.2 13C9.6 13 9.8 16 10.5 18.2C9 20.5 8.6 23.2 9.5 26C10.5 29 13 30 16 30C19 30 21.5 29 22.5 26C23.4 23.2 22.6 20.6 21.6 19C21.9 17.4 21.5 15 20 15C18.8 15 17.6 16.4 16.8 18" />
    <path d="M15.2 18V4.5M16.8 18V4.5" />
    <rect x="14.5" y="0.8" width="3" height="3.7" rx="0.8" />
    <path d="M14.5 1.9h-1.4M14.5 3.5h-1.4M17.5 1.9h1.4M17.5 3.5h1.4" />
    <rect x="13.5" y="22" width="5" height="1.6" rx="0.5" />
    <path d="M14 26.5h4" />
  </g>
);

const synth = (
  <>
    <rect x="2" y="9" width="28" height="15" rx="2" />
    <circle cx="6.5" cy="13" r="1.3" />
    <circle cx="11" cy="13" r="1.3" />
    <rect x="17" y="11.5" width="9" height="3" rx="0.6" />
    <path d="M2 17h28M14 17v7M6 21v3M10 21v3M18 21v3M22 21v3M26 21v3" />
    <path d="M5 17h2v4H5zM9 17h2v4H9zM17 17h2v4h-2zM21 17h2v4h-2zM25 17h2v4h-2z" fill="currentColor" />
  </>
);

/** The instrument, shrunk to the top left, with a microphone in the bottom-right corner. */
function withVoice(id: string, instrument: React.ReactNode, transform: string) {
  return (
    <>
      <mask id={id}>
        <rect width="32" height="32" fill="white" />
        <circle cx="25" cy="24.5" r="8.5" fill="black" />
      </mask>
      <g mask={`url(#${id})`}>
        <g transform={transform}>{instrument}</g>
      </g>
      <g transform="translate(18.5 16.5) scale(0.42)" strokeWidth="4">
        <rect x="12" y="3" width="8" height="14" rx="4" />
        <path d="M8 13v1a8 8 0 0 0 16 0v-1M16 22v6M11 28h10" />
      </g>
    </>
  );
}

const DRAWINGS: Record<Instrument, React.ReactNode> = {
  drums,
  bass,
  guitar,
  "guitar-voice": withVoice("voice-mask-guitar", guitar, "translate(-1.5 -1.5) scale(0.9)"),
  synth,
  "synth-voice": withVoice("voice-mask-synth", synth, "translate(0 -4) scale(0.78)"),
};

export function InstrumentIcon({ instrument, className = "h-6 w-6" }: { instrument: Instrument; className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={instrumentLabel(instrument)}
    >
      {DRAWINGS[instrument]}
    </svg>
  );
}
