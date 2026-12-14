import React, {
  PropsWithChildren,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, AppStateStatus, Modal } from 'react-native';
import AppUpdateScreen, { AppUpdatePhase } from '../screens/AppUpdateScreen';
import {
  deleteDownloadedApk,
  downloadReleaseApk,
  fetchLatestRelease,
  getApkVersion,
  getApkVersionCode,
  getCurrentAppVersion,
  getCurrentAppVersionCode,
  getLastUpdateCode,
  installApk,
  markUpdateInstalled,
} from '../services/appUpdate';
import {
  AppRelease,
  isNewerVersion,
  resolveUpdateVersion,
} from '../utils/appUpdate';

const RECHECK_THROTTLE_MS = 60_000;

export type AppUpdateStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'available'
  | 'no-apk'
  | 'error';

export interface AppUpdateContextValue {
  /** Installed version name, read from the native package manager. */
  currentVersion: string;
  /** Result of the most recent check, used by the settings section. */
  status: AppUpdateStatus;
  /** Version of the release that is being downloaded or is ready. */
  availableVersion: string | null;
  /** Last time a check finished successfully or not. */
  lastCheckedAt: number | null;
  /** User-initiated check, e.g. from the "App Update" settings section. */
  checkNow: () => void;
}

const AppUpdateContext = createContext<AppUpdateContextValue | undefined>(
  undefined,
);

function describeError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong while downloading the update.';
}

/**
 * Owns the in-app App Update flow:
 *
 * - checks GitHub Releases on launch and on foreground resume,
 * - downloads the APK in-app and opens the Android installer,
 * - keeps a mandatory, non-dismissible update screen,
 * - never opens GitHub. A release without an APK asset shows an in-app
 *   "direct download isn't available" message instead.
 */
export const AppUpdateProvider: React.FC<PropsWithChildren> = ({
  children,
}) => {
  const [release, setRelease] = useState<AppRelease | null>(null);
  const [phase, setPhase] = useState<AppUpdatePhase>('downloading');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [currentVersion, setCurrentVersion] = useState('');
  const [status, setStatus] = useState<AppUpdateStatus>('idle');
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);

  const lastCheckRef = useRef(0);
  const downloadedPathRef = useRef<string | null>(null);
  const activeReleaseRef = useRef<AppRelease | null>(null);
  const apkCodeRef = useRef<number | null>(null);
  const releaseRef = useRef<AppRelease | null>(null);
  const phaseRef = useRef<AppUpdatePhase>('downloading');

  useEffect(() => {
    releaseRef.current = release;
  }, [release]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  /** Downloads the APK, verifies its real version, and only then shows the gate. */
  const prepareUpdate = useCallback(
    async (target: AppRelease, installedVersion: string) => {
      activeReleaseRef.current = target;

      if (!target.apk) {
        setError(null);
        setPhase('no-apk');
        setRelease(target);
        setStatus('no-apk');
        setAvailableVersion(target.version);
        return;
      }

      setError(null);
      setProgress(0);
      setPhase('downloading');
      setStatus('available');
      setAvailableVersion(target.version);

      try {
        const path = await downloadReleaseApk(target.apk, setProgress);
        const [apkVersion, apkCode, installedCode, lastCode] = await Promise.all([
          getApkVersion(path),
          getApkVersionCode(path),
          getCurrentAppVersionCode(),
          getLastUpdateCode(),
        ]);
        const effectiveVersion = resolveUpdateVersion(
          target.version,
          apkVersion,
        );

        // Version name decides whether an update exists: the installed build
        // may be a per-ABI APK whose versionCode was multiplied in build.gradle
        // and can outrank a newer universal APK's code. versionCode is only a
        // tie-breaker for re-published builds of the same version.
        const versionIsNewer = isNewerVersion(
          effectiveVersion,
          installedVersion,
        );
        const baselineCode = Math.max(installedCode ?? 0, lastCode ?? 0);
        const codeIsNewer = apkCode !== null && apkCode > baselineCode;

        if (!versionIsNewer && !codeIsNewer) {
          await deleteDownloadedApk(path);
          setAvailableVersion(null);
          setStatus('up-to-date');
          return;
        }

        apkCodeRef.current = apkCode;
        downloadedPathRef.current = path;
        setRelease({ ...target, version: effectiveVersion });
        setAvailableVersion(effectiveVersion);
        setProgress(100);
        setPhase('ready');
        setStatus('available');
      } catch (downloadError) {
        setError(describeError(downloadError));
        setPhase('error');
        setRelease(target);
        setStatus('error');
      }
    },
    [],
  );

  const checkForUpdate = useCallback(
    async (force: boolean = false, manual: boolean = false) => {
      // Never interrupt an install or a download that is already in progress.
      if (
        releaseRef.current &&
        !force &&
        phaseRef.current !== 'error' &&
        phaseRef.current !== 'no-apk'
      ) {
        return;
      }

      const now = Date.now();
      if (!force && now - lastCheckRef.current < RECHECK_THROTTLE_MS) {
        return;
      }
      lastCheckRef.current = now;

      if (manual) {
        setError(null);
        setStatus('checking');
      }

      try {
        const installedVersion = await getCurrentAppVersion();
        setCurrentVersion(installedVersion);
        const latest = await fetchLatestRelease();
        setLastCheckedAt(Date.now());

        if (!latest) {
          if (manual) setStatus('up-to-date');
          return;
        }

        // Compare the release tag first: an up-to-date install must not
        // download the same APK again on every launch/resume.
        if (!isNewerVersion(latest.version, installedVersion)) {
          setAvailableVersion(null);
          setStatus('up-to-date');
          return;
        }

        await prepareUpdate(latest, installedVersion);
      } catch (checkError) {
        if (manual) {
          setError(describeError(checkError));
          setStatus('error');
        }
        // A failed automatic check must never break or block the app.
      }
    },
    [prepareUpdate],
  );

  const checkRef = useRef(checkForUpdate);
  useEffect(() => {
    checkRef.current = checkForUpdate;
  }, [checkForUpdate]);

  useEffect(() => {
    checkRef.current(true, false);

    const subscription = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        if (nextState === 'active') {
          checkRef.current(false, false);
        }
      },
    );

    return () => subscription.remove();
  }, []);

  const handleInstall = useCallback(async () => {
    const target = activeReleaseRef.current ?? releaseRef.current;
    if (!target) return;

    if (!downloadedPathRef.current) {
      const installedVersion = await getCurrentAppVersion();
      await prepareUpdate(target, installedVersion);
      return;
    }

    setPhase('installing');
    setError(null);

    try {
      await installApk(downloadedPathRef.current);
      if (apkCodeRef.current !== null) {
        await markUpdateInstalled(apkCodeRef.current);
      }
      // The system installer takes over; if the user backs out, allow retrying.
      setTimeout(() => {
        setPhase(current => (current === 'installing' ? 'ready' : current));
      }, 5000);
    } catch (installError) {
      setError(describeError(installError));
      setPhase('error');
      setStatus('error');
    }
  }, [prepareUpdate]);

  const handleRetry = useCallback(() => {
    const target = activeReleaseRef.current ?? releaseRef.current;
    if (!target) return;
    getCurrentAppVersion().then(installedVersion =>
      prepareUpdate(target, installedVersion),
    );
  }, [prepareUpdate]);

  const handleRecheck = useCallback(() => {
    checkRef.current(true, true);
  }, []);

  const checkNow = useCallback(() => {
    checkRef.current(true, true);
  }, []);

  useEffect(() => {
    return () => {
      deleteDownloadedApk(downloadedPathRef.current);
    };
  }, []);

  const value = useMemo<AppUpdateContextValue>(
    () => ({
      currentVersion,
      status,
      availableVersion,
      lastCheckedAt,
      checkNow,
    }),
    [currentVersion, status, availableVersion, lastCheckedAt, checkNow],
  );

  return (
    <AppUpdateContext.Provider value={value}>
      {children}
      {release && (
        <Modal
          visible
          animationType="fade"
          presentationStyle="overFullScreen"
          statusBarTranslucent
          onRequestClose={() => undefined}
        >
          <AppUpdateScreen
            release={release}
            currentVersion={currentVersion}
            phase={phase}
            progress={progress}
            error={error}
            onInstall={handleInstall}
            onRetry={handleRetry}
            onRecheck={handleRecheck}
          />
        </Modal>
      )}
    </AppUpdateContext.Provider>
  );
};

export const useAppUpdate = (): AppUpdateContextValue => {
  const context = useContext(AppUpdateContext);
  if (!context) {
    throw new Error('useAppUpdate must be used within AppUpdateProvider');
  }
  return context;
};

export default AppUpdateProvider;
