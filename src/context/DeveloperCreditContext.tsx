import React, {
  PropsWithChildren,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AppState, AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DeveloperCreditPopup from '../components/DeveloperCreditPopup';
import { useAppUpdate } from './AppUpdateContext';
import {
  CREDIT_RETRY_MS,
  LAST_CREDIT_SHOWN_KEY,
  creditCooldownPassed,
  nextCreditDelay,
} from '../utils/developerCredit';
import { isForegroundMediaPlaying } from '../utils/foregroundMedia';

const TICK_MS = 10_000;

interface DeveloperCreditContextValue {
  /** True while the optional thank-you popup is on screen. */
  isVisible: boolean;
}

const DeveloperCreditContext = createContext<
  DeveloperCreditContextValue | undefined
>(undefined);

/**
 * Shows a dismissible developer-credit popup after a few minutes of active
 * use, at most once a day. It waits while a video is playing or the mandatory
 * update gate is on screen, then tries again after a short pause.
 */
export const DeveloperCreditProvider: React.FC<PropsWithChildren> = ({
  children,
}) => {
  const { isUpdateGateVisible } = useAppUpdate();
  const [isVisible, setIsVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const lastShownRef = useRef<number | null>(null);
  const activeMsRef = useRef(0);
  const lastTickRef = useRef(0);
  const thresholdRef = useRef(nextCreditDelay());
  const gateRef = useRef(false);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    gateRef.current = isUpdateGateVisible;
  }, [isUpdateGateVisible]);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(LAST_CREDIT_SHOWN_KEY)
      .then(value => {
        if (cancelled) return;
        const parsed = value === null ? NaN : Number(value);
        lastShownRef.current = Number.isFinite(parsed) ? parsed : null;
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const recordShown = useCallback(() => {
    const now = Date.now();
    lastShownRef.current = now;
    activeMsRef.current = 0;
    thresholdRef.current = nextCreditDelay();
    AsyncStorage.setItem(LAST_CREDIT_SHOWN_KEY, String(now)).catch(
      () => undefined,
    );
  }, []);

  const stopTicker = useCallback(() => {
    if (tickRef.current !== null) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!ready) return;

    const canShow = () => {
      const now = Date.now();
      return (
        AppState.currentState === 'active' &&
        !isForegroundMediaPlaying() &&
        !gateRef.current &&
        creditCooldownPassed(lastShownRef.current, now)
      );
    };

    const tick = () => {
      const now = Date.now();
      if (lastTickRef.current > 0) {
        activeMsRef.current += now - lastTickRef.current;
      }
      lastTickRef.current = now;

      if (activeMsRef.current < thresholdRef.current) return;

      if (!canShow()) {
        // Move the next attempt a little into the future without showing
        // anything over a video or an update. Once the daily cooldown is in
        // effect, stop ticking until the next app resume.
        if (!creditCooldownPassed(lastShownRef.current, now)) {
          stopTicker();
          lastTickRef.current = 0;
          return;
        }
        activeMsRef.current = thresholdRef.current - CREDIT_RETRY_MS;
        return;
      }

      setIsVisible(true);
      recordShown();
      stopTicker();
      lastTickRef.current = 0;
    };

    const startTicker = () => {
      if (tickRef.current !== null) return;
      lastTickRef.current = Date.now();
      tickRef.current = setInterval(tick, TICK_MS);
    };

    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        startTicker();
      } else {
        // Count only time the app was actually in the foreground.
        if (lastTickRef.current > 0) {
          activeMsRef.current += Date.now() - lastTickRef.current;
          lastTickRef.current = 0;
        }
        stopTicker();
      }
    };

    if (AppState.currentState === 'active') {
      startTicker();
    }
    const subscription = AppState.addEventListener(
      'change',
      handleAppStateChange,
    );

    return () => {
      subscription.remove();
      stopTicker();
    };
  }, [ready, recordShown, stopTicker]);

  const handleClose = useCallback(() => {
    setIsVisible(false);
    // Resume counting toward the next (day-later) opportunity on app resume.
  }, []);

  return (
    <DeveloperCreditContext.Provider
      value={{ isVisible }}
    >
      {children}
      {isVisible && <DeveloperCreditPopup onClose={handleClose} />}
    </DeveloperCreditContext.Provider>
  );
};

export const useDeveloperCredit = (): DeveloperCreditContextValue => {
  const context = useContext(DeveloperCreditContext);
  if (!context) {
    throw new Error(
      'useDeveloperCredit must be used within DeveloperCreditProvider',
    );
  }
  return context;
};
