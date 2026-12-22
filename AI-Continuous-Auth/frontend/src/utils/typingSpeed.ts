// Typing speed measured over *active* typing time only.
//
// Dividing keystrokes by (last key - first key) counts every pause (reading,
// thinking, switching tabs) as typing, so a normal typist who types a few words
// and stops reads as 9-15 WPM and gets flagged as "slow". Gaps longer than
// TYPING_PAUSE_MS are treated as pauses and excluded.

export const TYPING_PAUSE_MS = 2000;
const MIN_ACTIVE_MS = 2000;

/** Words per minute (5 keystrokes = 1 word) from keystroke timestamps in ms. */
export function activeWpm(times: number[], minKeys = 10): number {
  if (times.length < minKeys) return 0;
  let activeMs = 0;
  let strokes = 0;
  for (let i = 1; i < times.length; i++) {
    const gap = times[i] - times[i - 1];
    if (gap > 0 && gap <= TYPING_PAUSE_MS) {
      activeMs += gap;
      strokes++;
    }
  }
  if (strokes < minKeys - 1 || activeMs < MIN_ACTIVE_MS) return 0;
  return Math.round((strokes / 5 / activeMs) * 60000);
}
