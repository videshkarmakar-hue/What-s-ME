/** Scheduling rules for the optional developer-credit popup. */

export const LAST_CREDIT_SHOWN_KEY = '@whatsme_developer_credit_last_shown';

/** At most one gentle prompt per day. */
export const CREDIT_COOLDOWN_MS = 24 * 60 * 60 * 1000;

/** Wait a few minutes of *active* use before the first prompt. */
export const CREDIT_MIN_DELAY_MS = 3 * 60 * 1000;
export const CREDIT_MAX_DELAY_MS = 7 * 60 * 1000;

/** If the moment is bad (video/update), try again after this much active use. */
export const CREDIT_RETRY_MS = 90 * 1000;

/** Random active-use threshold for the next prompt. */
export function nextCreditDelay(random: () => number = Math.random): number {
  const value = random();
  const bounded = Math.min(1, Math.max(0, value));
  return (
    CREDIT_MIN_DELAY_MS + bounded * (CREDIT_MAX_DELAY_MS - CREDIT_MIN_DELAY_MS)
  );
}

/** Whether enough time has passed since the last prompt. */
export function creditCooldownPassed(
  a: number | null,
  b: number = Date.now(),
): boolean {
  if (a === null || !Number.isFinite(a)) return true;
  if (b === null || !Number.isFinite(b)) return true;
  return Math.abs(a - b) >= CREDIT_COOLDOWN_MS;
}
