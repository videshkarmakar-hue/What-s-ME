import React, { useEffect, useMemo } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcon from 'react-native-vector-icons/MaterialCommunityIcons';
import { AppRelease } from '../utils/appUpdate';
import { useTheme } from '../context/ThemeContext';

export type AppUpdatePhase =
  | 'downloading'
  | 'ready'
  | 'installing'
  | 'error'
  | 'no-apk';

interface AppUpdateScreenProps {
  release: AppRelease;
  currentVersion?: string;
  phase: AppUpdatePhase;
  progress: number;
  error: string | null;
  onInstall: () => void;
  onRetry: () => void;
  onRecheck: () => void;
}

/**
 * Mandatory, non-dismissible App Update screen. It never opens GitHub:
 * an APK asset is downloaded and installed in-app, and a release without an
 * APK asset shows an in-app message instead.
 */
const AppUpdateScreen: React.FC<AppUpdateScreenProps> = ({
  release,
  currentVersion,
  phase,
  progress,
  error,
  onInstall,
  onRetry,
  onRecheck,
}) => {
  const { theme } = useTheme();

  // No back gesture/button can dismiss a required update.
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => true,
    );
    return () => subscription.remove();
  }, []);

  const isDownloading = phase === 'downloading';
  const isInstalling = phase === 'installing';
  const isError = phase === 'error';
  const hasNoApk = phase === 'no-apk' || !release.apk;
  const isBusy = isDownloading || isInstalling;

  const busyText = isInstalling
    ? 'Installing update…'
    : `Downloading update… ${progress}%`;

  const subtitle = useMemo(() => {
    if (hasNoApk) {
      return 'A direct download isn’t available for this release yet.';
    }
    if (isError) {
      return 'The update didn’t finish downloading. Retry to continue.';
    }
    if (isInstalling) {
      return 'Finish the installation in the system dialog to continue.';
    }
    if (isDownloading) {
      return 'Downloading the latest version. This update is required.';
    }
    return 'The new version is ready to install.';
  }, [hasNoApk, isError, isInstalling, isDownloading]);

  return (
    <SafeAreaView
      style={[styles.overlay, { backgroundColor: theme.background }]}
      edges={['top', 'bottom']}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.heroBadge,
            {
              backgroundColor: theme.surfaceContainer,
              borderColor: theme.outlineVariant,
            },
          ]}
        >
          <MaterialIcon name="sync" size={34} color={theme.brand} />
        </View>

        <View style={styles.headline}>
          <Text style={[styles.title, { color: theme.onSurface }]}>
            App Update
          </Text>
          <Text style={[styles.subtitle, { color: theme.onSurfaceVariant }]}>
            {subtitle}
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.surfaceContainerLowest,
              borderColor: theme.outlineVariant,
            },
          ]}
        >
          <Text style={[styles.cardLabel, { color: theme.onSurfaceVariant }]}>
            NEW VERSION
          </Text>
          <View style={styles.versionRow}>
            <Text style={[styles.version, { color: theme.onSurface }]}>
              {release.version}
            </Text>
            {currentVersion && currentVersion !== release.version ? (
              <Text
                style={[
                  styles.versionFrom,
                  { color: theme.onSurfaceVariant },
                ]}
              >
                from {currentVersion}
              </Text>
            ) : null}
          </View>

          <View
            style={[styles.divider, { backgroundColor: theme.outlineVariant }]}
          />

          <Text style={[styles.cardLabel, { color: theme.onSurfaceVariant }]}>
            WHAT’S NEW
          </Text>
          <Text style={[styles.notes, { color: theme.onSurfaceVariant }]}>
            {release.notes.trim() ||
              'Bug fixes and performance improvements.'}
          </Text>
        </View>

        {!hasNoApk && !isError && (
          <View style={styles.progressBlock}>
            <View
              style={[
                styles.progressTrack,
                {
                  backgroundColor: theme.surfaceContainer,
                  borderColor: theme.outlineVariant,
                },
              ]}
            >
              <View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: theme.brand,
                    width: `${isInstalling ? 100 : progress}%`,
                  },
                ]}
              />
            </View>
            <Text
              style={[
                styles.progressLabel,
                { color: theme.onSurfaceVariant },
              ]}
            >
              {isBusy ? busyText : 'Ready to install'}
            </Text>
          </View>
        )}

        {hasNoApk && (
          <View
            style={[
              styles.notice,
              {
                backgroundColor: theme.surfaceContainerLowest,
                borderColor: theme.outlineVariant,
              },
            ]}
          >
            <MaterialIcon
              name="information-outline"
              size={22}
              color={theme.brand}
            />
            <Text style={[styles.noticeTitle, { color: theme.onSurface }]}>
              No direct APK in this release
            </Text>
            <Text
              style={[styles.noticeBody, { color: theme.onSurfaceVariant }]}
            >
              A direct download isn’t available for this release, so the app
              won’t open GitHub. Please check again later.
            </Text>
          </View>
        )}

        {isError && (
          <Text style={[styles.errorText, { color: theme.error }]}>
            {error ?? 'Something went wrong while downloading the update.'}
          </Text>
        )}

        {hasNoApk ? (
          <TouchableOpacity
            style={[styles.primaryButton, { backgroundColor: theme.brand }]}
            onPress={onRecheck}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <Text style={styles.primaryButtonText}>Check again</Text>
          </TouchableOpacity>
        ) : isError ? (
          <TouchableOpacity
            style={[styles.primaryButton, { backgroundColor: theme.brand }]}
            onPress={onRetry}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <Text style={styles.primaryButtonText}>Retry download</Text>
          </TouchableOpacity>
        ) : isBusy ? (
          <View
            style={[
              styles.busyButton,
              {
                backgroundColor: theme.surfaceContainerLow,
                borderColor: theme.outlineVariant,
              },
            ]}
          >
            <ActivityIndicator size="small" color={theme.brand} />
            <Text style={[styles.busyButtonText, { color: theme.onSurface }]}>
              {busyText}
            </Text>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.primaryButton, { backgroundColor: theme.brand }]}
            onPress={onInstall}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <MaterialIcon
              name="download"
              size={18}
              color="#FFFFFF"
              style={styles.buttonIcon}
            />
            <Text style={styles.primaryButtonText}>Install update</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Text style={[styles.footerNotice, { color: theme.onSurfaceVariant }]}>
          This update cannot be skipped. The app stays on this screen until the
          new version is installed.
        </Text>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  heroBadge: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 22,
  },
  headline: {
    alignItems: 'center',
    marginBottom: 28,
    paddingHorizontal: 8,
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.6,
    lineHeight: 36,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 10,
    maxWidth: 310,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    marginBottom: 24,
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
  },
  versionRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    marginTop: 4,
    marginBottom: 14,
  },
  version: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  versionFrom: {
    fontSize: 13,
    fontWeight: '500',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginBottom: 14,
  },
  notes: {
    fontSize: 13.5,
    lineHeight: 21,
    marginTop: 8,
  },
  progressBlock: {
    paddingHorizontal: 4,
    marginBottom: 22,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    borderWidth: 1,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 10,
    letterSpacing: 0.3,
  },
  notice: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    marginBottom: 22,
  },
  noticeTitle: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 10,
  },
  noticeBody: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 6,
  },
  errorText: {
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 16,
  },
  primaryButton: {
    height: 52,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  buttonIcon: {
    marginRight: 10,
  },
  busyButton: {
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  busyButtonText: {
    fontSize: 15,
    fontWeight: '500',
    letterSpacing: -0.2,
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 12,
  },
  footerNotice: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    maxWidth: 340,
    alignSelf: 'center',
  },
});

export default AppUpdateScreen;
