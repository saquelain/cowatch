// Decides whether to nudge local playback after the partner's periodic `state`.
// Netflix seeks are slower than a local player's, so the threshold is a bit wider
// than on Android. Only the host is the source of truth, so the two sides never chase
// each other.

export const DRIFT_THRESHOLD_MS = 2500;
const MAX_TRANSIT_MS = 2000;

/**
 * @returns {{seekToMs: number|null, play: boolean|null} | null}
 */
export function driftCorrection({ isHost, localPositionMs, localPlaying, remote, nowMs, thresholdMs = DRIFT_THRESHOLD_MS }) {
  if (isHost) return null;
  const transit = Math.min(Math.max(nowMs - remote.sentAtMs, 0), MAX_TRANSIT_MS);
  const expected = remote.playing ? remote.positionMs + transit : remote.positionMs;
  let play = null;
  if (remote.playing && !localPlaying) play = true;
  else if (!remote.playing && localPlaying) play = false;
  const seekToMs = Math.abs(expected - localPositionMs) > thresholdMs ? Math.round(expected) : null;
  if (seekToMs === null && play === null) return null;
  return { seekToMs, play };
}
