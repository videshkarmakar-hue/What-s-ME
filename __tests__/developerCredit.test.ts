import {
  CREDIT_COOLDOWN_MS,
  CREDIT_MAX_DELAY_MS,
  CREDIT_MIN_DELAY_MS,
  creditCooldownPassed,
  nextCreditDelay,
} from '../src/utils/developerCredit';
import {
  isForegroundMediaPlaying,
  setForegroundMediaPlaying,
} from '../src/utils/foregroundMedia';

describe('developer credit scheduling', () => {
  it('keeps the random delay within the active-use window', () => {
    expect(nextCreditDelay(() => 0)).toBe(CREDIT_MIN_DELAY_MS);
    expect(nextCreditDelay(() => 1)).toBe(CREDIT_MAX_DELAY_MS);
    expect(nextCreditDelay(() => 0.5)).toBeGreaterThanOrEqual(
      CREDIT_MIN_DELAY_MS,
    );
    expect(nextCreditDelay(() => 0.5)).toBeLessThanOrEqual(
      CREDIT_MAX_DELAY_MS,
    );
  });

  it('allows the first prompt and enforces a day of quiet afterwards', () => {
    const now = 1_000_000_000;
    expect(creditCooldownPassed(null, now)).toBe(true);
    expect(
      creditCooldownPassed(now + CREDIT_COOLDOWN_MS - 1, now),
    ).toBe(false);
    expect(creditCooldownPassed(now + CREDIT_COOLDOWN_MS, now)).toBe(true);
  });
});

describe('foreground media flag', () => {
  it('tracks nested viewers and returns to idle', () => {
    // Keep the module-level counter balanced for other tests.
    while (isForegroundMediaPlaying()) {
      setForegroundMediaPlaying(false);
    }

    expect(isForegroundMediaPlaying()).toBe(false);
    setForegroundMediaPlaying(true);
    expect(isForegroundMediaPlaying()).toBe(true);
    setForegroundMediaPlaying(false);
    expect(isForegroundMediaPlaying()).toBe(false);
  });
});
