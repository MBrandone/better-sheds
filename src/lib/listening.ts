/** Share of a recording someone must actually hear before they can comment on it. */
export const LISTEN_THRESHOLD = 0.9;

/**
 * Tracks which seconds of a recording have really been heard.
 * Seeking forward doesn't count, and replaying the same part doesn't count twice.
 */
export class ListenCoverage {
  private heard: Uint8Array;
  private count = 0;
  private last: number | null = null;

  constructor(private readonly duration: number) {
    this.heard = new Uint8Array(Math.max(1, Math.ceil(duration)));
  }

  /** Call on every playback time update while audio is playing. */
  update(time: number) {
    const prev = this.last;
    this.last = time;
    if (prev === null) return;
    const delta = time - prev;
    // Normal playback advances in small steps; anything else is a seek.
    if (delta <= 0 || delta > 1.5) return;
    for (let s = Math.floor(prev); s <= Math.floor(time) && s < this.heard.length; s++) {
      if (s >= 0 && !this.heard[s]) {
        this.heard[s] = 1;
        this.count++;
      }
    }
  }

  /** Call on seek/pause so the next update isn't mistaken for continuous playback. */
  reset() {
    this.last = null;
  }

  get heardSeconds() {
    return this.count;
  }

  get ratio() {
    return this.count / this.heard.length;
  }

  get complete() {
    return this.ratio >= LISTEN_THRESHOLD;
  }
}
