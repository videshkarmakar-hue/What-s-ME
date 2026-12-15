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
  getAutoDownload,
  getAutoInstall,
  getCurrentAppVersion,
  getCurrentAppVersionCode,
  getLastUpdateCode,
  installApk,
  isOnWifi,
  markUpdateInstalled,
  saveAutoDownload,
  saveAutoInstall,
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
  /** "Wi-Fi only" preference: auto-download only on Wi-Fi. */
  autoDownload: boolean;
  setAutoDownload: (enabled: boolean) => void;
  /** "Background install": hand the APK to the installer after download. */
  autoInstall: boolean;
  setAutoInstall: (enabled: boolean) => void;
  /** Seconds left for the active download, when it can be estimated. */
  etaSeconds: number | null;
  /** True while the mandatory update modal is on screen. */
  isUpdateGateVisible: boolean;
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
  const [autoDownload, setAutoDownloadState] = useState(true);
  const [autoInstall, setAutoInstallState] = useState(true);
  const [etaSeconds, setEtaSeconds] = useState<number | null>(null);

  const lastCheckRef = useRef(0);
  const downloadedPathRef = useRef<string | null>(null);
  const activeReleaseRef = useRef<AppRelease | null>(null);
  const apkCodeRef = useRef<number | null>(null);
  const releaseRef = useRef<AppRelease | null>(null);
  const phaseRef = useRef<AppUpdatePhase>('downloading');
  const autoInstallRef = useRef(true);
  const downloadStartedRef = useRef(0);

  useEffect(() => {
    releaseRef.current = release;
  }, [release]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    getAutoDownload().then(setAutoDownloadState);
    getAutoInstall().then(enabled => {
      autoInstallRef.current = enabled;
      setAutoInstallState(enabled);
    });
  }, []);

  /** Opens the system installer for an already downloaded APK. */
  const launchInstaller = useCallback(async (path: string) => {
    setPhase('installing');
    setError(null);

    try {
      await installApk(path);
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
  }, []);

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
      setEtaSeconds(null);
      setPhase('downloading');
      setStatus('available');
      setAvailableVersion(target.version);
      // Show the gate (with the progress bar) while the APK downloads.
      setRelease(target);

      downloadStartedRef.current = Date.now();
      const totalBytes = target.apk.size;

      const handleProgress = (value: number) => {
        setProgress(value);

        // Estimate the remaining time from the average speed so far.
        const elapsed = (Date.now() - downloadStartedRef.current) / 1000;
        const downloaded = totalBytes * (value / 100);
        if (elapsed > 1 && downloaded > 0) {
          const speed = downloaded / elapsed;
          setEtaSeconds((totalBytes - downloaded) / speed);
        }
      };

      try {
        const path = await downloadReleaseApk(target.apk, handleProgress);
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
          setRelease(null);
          setAvailableVersion(null);
          setStatus('up-to-date');
          return;
        }

        apkCodeRef.current = apkCode;
        downloadedPathRef.current = path;
        setRelease({ ...target, version: effectiveVersion });
        setAvailableVersion(effectiveVersion);
        setProgress(100);
        setEtaSeconds(null);
        setPhase('ready');
        setStatus('available');

        // "Background install": hand straight over to the system installer.
        if (autoInstallRef.current) {
          await launchInstaller(path);
        }
      } catch (downloadError) {
        setError(describeError(downloadError));
        setEtaSeconds(null);
        setPhase('error');
        setRelease(target);
        setStatus('error');
      }
    },
    [launchInstaller],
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

        // A release without an APK has nothing to download; show the in-app
        // "no direct download" notice immediately.
        if (!latest.apk) {
          await prepareUpdate(latest, installedVersion);
          return;
        }

        const wantsAutoDownload = await getAutoDownload();
        setAutoDownloadState(wantsAutoDownload);

        // Auto-downloading respects the Wi-Fi preference. Otherwise the gate
        // still opens, but the download waits for the user's tap.
        const onWifi = await isOnWifi();
        if (!wantsAutoDownload || !onWifi) {
          activeReleaseRef.current = latest;
          setError(null);
          setProgress(0);
          setRelease(latest);
          setAvailableVersion(latest.version);
          setPhase('available');
          setStatus('available');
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

    await launchInstaller(downloadedPathRef.current);
  }, [prepareUpdate, launchInstaller]);

  const handleRetry = useCallback(() => {
    const target = activeReleaseRef.current ?? releaseRef.current;
    if (!target) return;
    getCurrentAppVersion().then(installedVersion =>
      prepareUpdate(target, installedVersion),
    );
  }, [prepareUpdate]);

  const handleAutoDownloadChange = useCallback(
    (enabled: boolean) => {
      setAutoDownloadState(enabled);
      saveAutoDownload(enabled);

      // Turning the preference back on while staring at a pending update
      // should start the download right away, but only on Wi-Fi.
      const target = activeReleaseRef.current ?? releaseRef.current;
      if (
        !enabled ||
        !target?.apk ||
        phaseRef.current !== 'available'
      ) {
        return;
      }

      isOnWifi().then(onWifi => {
        if (!onWifi) return;
        getCurrentAppVersion().then(installedVersion =>
          prepareUpdate(target, installedVersion),
        );
      });
    },
    [prepareUpdate],
  );

  const handleAutoInstallChange = useCallback(
    (enabled: boolean) => {
      setAutoInstallState(enabled);
      autoInstallRef.current = enabled;
      saveAutoInstall(enabled);

      // A downloaded APK that is already waiting should install right away.
      if (
        enabled &&
        downloadedPathRef.current &&
        phaseRef.current === 'ready'
      ) {
        launchInstaller(downloadedPathRef.current);
      }
    },
    [launchInstaller],
  );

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
      autoDownload,
      setAutoDownload: handleAutoDownloadChange,
      autoInstall,
      setAutoInstall: handleAutoInstallChange,
      etaSeconds,
      isUpdateGateVisible: release !== null,
      checkNow,
    }),
    [
      currentVersion,
      status,
      availableVersion,
      lastCheckedAt,
      autoDownload,
      handleAutoDownloadChange,
      autoInstall,
      handleAutoInstallChange,
      etaSeconds,
      release,
      checkNow,
    ],
  );

  return (
    <AppUpdateContext.Provider value={value}>
      {children}
      {release && (
        <Modal
          visible
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => undefined}
        >
          <AppUpdateScreen
            release={release}
            phase={phase}
            progress={progress}
            etaSeconds={etaSeconds}
            error={error}
            autoDownload={autoDownload}
            onAutoDownloadChange={handleAutoDownloadChange}
            autoInstall={autoInstall}
            onAutoInstallChange={handleAutoInstallChange}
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
