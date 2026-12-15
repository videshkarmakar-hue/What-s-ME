/**
 * Tiny shared flag for full-screen media playback (the status viewer).
 *
 * The random developer-credit popup must never appear over a playing video,
 * so the viewer marks itself as "foreground media" while it is mounted and the
 * popup scheduler checks this before interrupting the user.
 */

let activeViewers = 0;

/** Called by the status viewer when it opens/closes. */
export function setForegroundMediaPlaying(playing: boolean): void {
  activeViewers = playing
    ? activeViewers + 1
    : Math.max(0, activeViewers - 1);
}

/** True while any full-screen media viewer is on screen. */
export function isForegroundMediaPlaying(): boolean {
  return activeViewers > 0;
}
