export const INSTRUMENTS = [
  { id: "drums", label: "Drums" },
  { id: "bass", label: "Bass" },
  { id: "guitar", label: "Guitar" },
  { id: "guitar-voice", label: "Guitar & voice" },
  { id: "synth", label: "Synth" },
  { id: "synth-voice", label: "Synth & voice" },
] as const;

export type Instrument = (typeof INSTRUMENTS)[number]["id"];

export function isInstrument(value: unknown): value is Instrument {
  return INSTRUMENTS.some((i) => i.id === value);
}

export function instrumentLabel(instrument: Instrument) {
  return INSTRUMENTS.find((i) => i.id === instrument)!.label;
}
