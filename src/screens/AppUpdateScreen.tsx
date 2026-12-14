import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import MaterialIcon from 'react-native-vector-icons/MaterialCommunityIcons';
import { AppRelease, formatApkSize, formatEta } from '../utils/appUpdate';
import { useTheme } from '../context/ThemeContext';

export type AppUpdatePhase =
  | 'available'
  | 'downloading'
  | 'ready'
  | 'installing'
  | 'error'
  | 'no-apk';

interface AppUpdateScreenProps {
  release: AppRelease;
  phase: AppUpdatePhase;
  progress: number;
  etaSeconds: number | null;
  error: string | null;
  autoDownload: boolean;
  onAutoDownloadChange: (enabled: boolean) => void;
  autoInstall: boolean;
  onAutoInstallChange: (enabled: boolean) => void;
  onInstall: () => void;
  onRetry: () => void;
  onRecheck: () => void;
}

/**
 * Mandatory, non-dismissible App Update popup.
 *
 * It is a centred card over a dimmed app (the React Native modal underneath is
 * transparent). There is no close control and the back gesture/button is
 * consumed, so the only way out is installing the update. It never opens
 * GitHub: a release without an APK shows an in-app message instead.
 */
const AppUpdateScreen: React.FC<AppUpdateScreenProps> = ({
  release,
  phase,
  progress,
  etaSeconds,
  error,
  autoDownload,
  onAutoDownloadChange,
  autoInstall,
  onAutoInstallChange,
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

  const isAvailable = phase === 'available';
  const isDownloading = phase === 'downloading';
  const isInstalling = phase === 'installing';
  const isError = phase === 'error';
  const hasNoApk = phase === 'no-apk' || !release.apk;
  const isBusy = isDownloading || isInstalling;
  const showProgress = !hasNoApk && !isError;

  const clampedProgress = Math.min(100, Math.max(0, progress));
  const totalBytes = release.apk?.size ?? 0;
  const totalLabel = formatApkSize(totalBytes);
  const downloadedLabel = formatApkSize(
    (totalBytes * clampedProgress) / 100,
  );

  const progressNote = isInstalling
    ? 'Installing…'
    : clampedProgress >= 100
    ? 'Downloaded'
    : isDownloading
    ? 'Downloading…'
    : 'Ready to download';

  const etaLabel =
    isDownloading && etaSeconds ? formatEta(etaSeconds) : progressNote;

  const primaryLabel = hasNoApk
    ? 'Check again'
    : isError
    ? 'Retry download'
    : isBusy
    ? isInstalling
      ? 'Installing…'
      : `Downloading… ${clampedProgress}%`
    : isAvailable
    ? 'Update Now!'
    : 'Install update';

  const primaryIcon = hasNoApk || isError ? 'refresh' : 'download';
  const handlePrimary = hasNoApk
    ? onRecheck
    : isError
    ? onRetry
    : onInstall;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      {/* Dimmed app behind the popup; also blocks taps to the app. */}
      <View
        style={[
          StyleSheet.absoluteFill,
          styles.scrim,
          { backgroundColor: theme.scrim },
        ]}
      />

      <ScrollView
        contentContainerStyle={styles.center}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.surfaceContainerLowest,
              borderColor: theme.outlineVariant,
              shadowColor: theme.shadow,
            },
          ]}
        >
          {/* Version + required marker (no close: the update is mandatory) */}
          <View style={styles.header}>
            <View style={styles.versionRow}>
              <View style={[styles.dot, { backgroundColor: theme.brand }]} />
              <View
                style={[
                  styles.pill,
                  { backgroundColor: theme.primaryContainer },
                ]}
              >
                <Text
                  style={[
                    styles.pillText,
                    { color: theme.onPrimaryContainer },
                  ]}
                >
                  {`v${release.version}`}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.requiredChip,
                {
                  backgroundColor: theme.surfaceContainerLow,
                  borderColor: theme.outlineVariant,
                },
              ]}
            >
              <MaterialIcon
                name="lock-outline"
                size={12}
                color={theme.onSurfaceVariant}
              />
              <Text
                style={[
                  styles.requiredText,
                  { color: theme.onSurfaceVariant },
                ]}
              >
                Required
              </Text>
            </View>
          </View>

          {/* Title */}
          <View>
            <Text style={[styles.eyebrow, { color: theme.brand }]}>
              What’s ME
            </Text>
            <Text style={[styles.title, { color: theme.onSurface }]}>
              Update Available
            </Text>
          </View>

          {/* Download progress */}
          {showProgress && (
            <View style={styles.progressBlock}>
              <View style={styles.progressHeader}>
                <Text
                  style={[styles.progressBytes, { color: theme.onSurface }]}
                >
                  {isAvailable
                    ? `${totalLabel || 'APK'} download`
                    : `${downloadedLabel || '0 MB'} / ${
                        totalLabel || 'APK'
                      }`}
                </Text>
                <Text style={[styles.progressPercent, { color: theme.brand }]}>
                  {`${clampedProgress}%`}
                </Text>
              </View>

              <View
                style={[
                  styles.progressTrack,
                  { backgroundColor: theme.surfaceContainerHigh },
                ]}
                accessibilityRole="progressbar"
                accessibilityLabel="Update download progress"
                accessibilityValue={{
                  min: 0,
                  max: 100,
                  now: clampedProgress,
                }}
              >
                <LinearGradient
                  colors={[theme.primaryContainer, theme.brand]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[
                    styles.progressFill,
                    { width: `${clampedProgress}%` },
                  ]}
                />
              </View>

              <View style={styles.progressFooter}>
                <Text
                  style={[
                    styles.progressNote,
                    { color: theme.onSurfaceVariant },
                  ]}
                >
                  {etaLabel}
                </Text>
              </View>
            </View>
          )}

          <View
            style={[styles.divider, { backgroundColor: theme.outlineVariant }]}
          />

          {/* Options */}
          <View style={styles.options}>
            <View style={styles.optionRow}>
              <View style={styles.optionText}>
                <Text style={[styles.optionTitle, { color: theme.onSurface }]}>
                  Wi-Fi only
                </Text>
                <Text
                  style={[
                    styles.optionBody,
                    { color: theme.onSurfaceVariant },
                  ]}
                >
                  Save mobile data
                </Text>
              </View>
              <Switch
                value={autoDownload}
                onValueChange={onAutoDownloadChange}
                trackColor={{
                  false: theme.surfaceContainerHigh,
                  true: theme.primaryContainer,
                }}
                thumbColor={autoDownload ? theme.brand : theme.surfaceContainerLowest}
                accessibilityLabel="Wi-Fi only"
              />
            </View>

            <View
              style={[
                styles.divider,
                { backgroundColor: theme.outlineVariant },
              ]}
            />

            <View style={styles.optionRow}>
              <View style={styles.optionText}>
                <Text style={[styles.optionTitle, { color: theme.onSurface }]}>
                  Background install
                </Text>
                <Text
                  style={[
                    styles.optionBody,
                    { color: theme.onSurfaceVariant },
                  ]}
                >
                  Install when the download finishes
                </Text>
              </View>
              <Switch
                value={autoInstall}
                onValueChange={onAutoInstallChange}
                trackColor={{
                  false: theme.surfaceContainerHigh,
                  true: theme.primaryContainer,
                }}
                thumbColor={autoInstall ? theme.brand : theme.surfaceContainerLowest}
                accessibilityLabel="Background install"
              />
            </View>
          </View>

          {/* No direct APK */}
          {hasNoApk && (
            <View
              style={[
                styles.notice,
                {
                  backgroundColor: theme.surfaceContainerLow,
                  borderColor: theme.outlineVariant,
                },
              ]}
            >
              <MaterialIcon
                name="information-outline"
                size={20}
                color={theme.brand}
              />
              <Text
                style={[styles.noticeText, { color: theme.onSurfaceVariant }]}
              >
                This release doesn’t include a direct APK, so the app won’t
                open GitHub. Please check again later.
              </Text>
            </View>
          )}

          {isError && (
            <Text style={[styles.errorText, { color: theme.error }]}>
              {error ?? 'Something went wrong while downloading the update.'}
            </Text>
          )}

          {/* Action */}
          <View style={styles.actions}>
            <TouchableOpacity
              onPress={handlePrimary}
              disabled={isBusy}
              activeOpacity={0.9}
              accessibilityRole="button"
            >
              <LinearGradient
                colors={
                  isBusy
                    ? [theme.surfaceContainerHigh, theme.surfaceContainerHigh]
                    : [theme.brand, theme.primaryDark]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.primaryButton}
              >
                {isBusy ? (
                  <ActivityIndicator
                    size="small"
                    color={theme.onSurface}
                  />
                ) : (
                  <MaterialIcon
                    name={primaryIcon}
                    size={20}
                    color={theme.onBrand}
                    style={styles.buttonIcon}
                  />
                )}
                <Text
                  style={[
                    styles.primaryButtonText,
                    { color: isBusy ? theme.onSurface : theme.onBrand },
                  ]}
                >
                  {primaryLabel}
                </Text>
              </LinearGradient>
            </TouchableOpacity>

            <View style={styles.footerNoticeRow}>
              <MaterialIcon
                name="lock-outline"
                size={12}
                color={theme.onSurfaceVariant}
              />
              <Text
                style={[
                  styles.footerNotice,
                  { color: theme.onSurfaceVariant },
                ]}
              >
                This update can’t be skipped.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrim: {
    opacity: 0.45,
  },
  center: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    alignSelf: 'center',
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    gap: 24,
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  versionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  pillText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  requiredChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  requiredText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  eyebrow: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '800',
    marginBottom: 4,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  progressBlock: {
    gap: 6,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  progressBytes: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  progressPercent: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    width: '100%',
    height: 12,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  progressFooter: {
    alignItems: 'flex-end',
  },
  progressNote: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  options: {
    gap: 16,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  optionText: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
  },
  optionBody: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    marginTop: 2,
  },
  notice: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  noticeText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
  },
  errorText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
    textAlign: 'center',
  },
  actions: {
    gap: 12,
  },
  primaryButton: {
    height: 56,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  primaryButtonText: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  buttonIcon: {
    marginRight: 8,
  },
  footerNoticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  footerNotice: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
});

export default AppUpdateScreen;
