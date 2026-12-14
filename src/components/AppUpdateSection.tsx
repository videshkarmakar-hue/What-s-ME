import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MaterialIcon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useAppUpdate, AppUpdateStatus } from '../context/AppUpdateContext';
import { useTheme } from '../context/ThemeContext';

const STATUS_LABELS: Record<AppUpdateStatus, string> = {
  idle: 'Ready',
  checking: 'Checking',
  'up-to-date': 'Up to date',
  available: 'Update available',
  'no-apk': 'No direct download',
  error: 'Check failed',
};

/**
 * Minimal, self-contained "App Update" settings section. It reports the
 * installed version and the last check, and lets the user trigger the same
 * mandatory in-app update flow the app runs on launch.
 */
const AppUpdateSection: React.FC = () => {
  const { theme } = useTheme();
  const { currentVersion, status, availableVersion, checkNow } = useAppUpdate();

  const isChecking = status === 'checking';
  const statusColor = useMemo(() => {
    switch (status) {
      case 'available':
        return theme.brand;
      case 'error':
        return theme.error;
      case 'up-to-date':
        return theme.success;
      default:
        return theme.onSurfaceVariant;
    }
  }, [status, theme]);

  const statusLabel =
    status === 'available' && availableVersion
      ? `Update ${availableVersion}`
      : STATUS_LABELS[status];

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surfaceContainerLowest,
          borderColor: theme.outlineVariant,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View
          style={[
            styles.iconWrap,
            { backgroundColor: theme.surfaceContainer },
          ]}
        >
          <MaterialIcon name="sync" size={20} color={theme.brand} />
        </View>

        <View style={styles.headerText}>
          <Text style={[styles.title, { color: theme.onSurface }]}>
            Automatic updates
          </Text>
          <Text style={[styles.subtitle, { color: theme.onSurfaceVariant }]}>
            {currentVersion ? `Version ${currentVersion}` : 'Version —'}
          </Text>
        </View>

        <View style={styles.status}>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={[styles.statusText, { color: statusColor }]}>
            {statusLabel}
          </Text>
        </View>
      </View>

      <View
        style={[styles.divider, { backgroundColor: theme.outlineVariant }]}
      />

      <Text style={[styles.body, { color: theme.onSurfaceVariant }]}>
        Checks GitHub Releases on launch and when you return to the app. New
        versions download and install inside the app — no browser needed.
      </Text>

      <TouchableOpacity
        style={[
          styles.action,
          {
            borderColor: theme.outlineVariant,
            backgroundColor: theme.surfaceContainerLow,
          },
        ]}
        onPress={checkNow}
        disabled={isChecking}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Check for updates"
      >
        {isChecking ? (
          <ActivityIndicator size="small" color={theme.brand} />
        ) : (
          <MaterialIcon name="refresh" size={16} color={theme.brand} />
        )}
        <Text style={[styles.actionText, { color: theme.onSurface }]}>
          {isChecking ? 'Checking…' : 'Check for updates'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 120,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 14,
  },
  body: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  action: {
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '600',
  },
});

export default AppUpdateSection;
