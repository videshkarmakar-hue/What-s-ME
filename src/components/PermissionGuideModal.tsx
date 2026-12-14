import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MaterialCommunityIcon from 'react-native-vector-icons/MaterialCommunityIcons';
import MaterialIcon from 'react-native-vector-icons/MaterialIcons';
import { useTheme } from '../context/ThemeContext';

interface PermissionGuideModalProps {
  visible: boolean;
  type: 'whatsapp' | 'business';
  onContinue: () => void;
  onCancel: () => void;
}

interface Step {
  icon: string;
  title: string;
  body: string;
}

const STEPS: Step[] = [
  {
    icon: 'folder',
    title: '1. Locate Statuses',
    body: 'We open the Android picker directly at your WhatsApp Media folder.',
  },
  {
    icon: 'check-circle',
    title: '2. Confirm once',
    body: 'Tap "Use this folder" to enable instant photo and video saving.',
  },
  {
    icon: 'shield',
    title: '3. Always private',
    body: 'Read-only local access. Nothing ever leaves your phone.',
  },
];

/** Storage access guide shown before opening the Android folder picker. */
const PermissionGuideModal: React.FC<PermissionGuideModalProps> = ({
  visible,
  type: _type,
  onContinue,
  onCancel,
}) => {
  const { theme } = useTheme();
  const heroBg = theme.brand;
  const heroFg = '#FFFFFF';
  const heroCream = '#F5EBD0';

  return (
    <Modal
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <View
        style={[styles.root, { backgroundColor: heroBg }]}
      >
        {/* Burgundy hero band */}
        <View style={styles.hero}>
          <View style={styles.heroTopRow}>
            <Text style={[styles.brandName, { color: heroCream }]}>
              What&apos;s ME
            </Text>
            <TouchableOpacity
              style={styles.skipButton}
              onPress={onCancel}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Skip permission setup"
            >
              <Text
                style={[styles.skipText, { color: heroCream }]}
              >
                Skip
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.heroTitleBlock}>
            <Text
              style={[styles.eyebrow, { color: heroCream }]}
            >
              Permission setup
            </Text>
            <Text style={[styles.heroTitle, { color: heroFg }]}>
              One folder away from your statuses
            </Text>
          </View>
        </View>

        {/* Cream lower sheet */}
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.background },
          ]}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.sheetContent}
          >
            {STEPS.map((step, index) => (
              <React.Fragment key={step.title}>
                {index > 0 && (
                  <View
                    style={[
                      styles.divider,
                      { backgroundColor: theme.outlineVariant },
                    ]}
                  />
                )}
                <View style={styles.stepRow}>
                  <View
                    style={[
                      styles.stepIconCircle,
                      { backgroundColor: theme.primaryContainer },
                    ]}
                  >
                    <MaterialIcon
                      name={step.icon}
                      size={18}
                      color={theme.onPrimaryContainer}
                    />
                  </View>
                  <View style={styles.stepText}>
                    <Text
                      style={[
                        styles.stepTitle,
                        { color: theme.onSurface },
                      ]}
                    >
                      {step.title}
                    </Text>
                    <Text
                      style={[
                        styles.stepBody,
                        { color: theme.onSurfaceVariant },
                      ]}
                    >
                      {step.body}
                    </Text>
                  </View>
                </View>
              </React.Fragment>
            ))}

            <TouchableOpacity
              style={[styles.continueButton, { backgroundColor: theme.brand }]}
              onPress={onContinue}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Continue to folder picker"
            >
              <MaterialCommunityIcon
                name="arrow-right"
                size={20}
                color={theme.onBrand}
              />
              <Text style={[styles.continueText, { color: theme.onBrand }]}>
                Continue to folder picker
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  hero: {
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 32,
    gap: 24,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandName: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
  },
  skipButton: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  skipText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  heroTitleBlock: {
    gap: 8,
    paddingTop: 12,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  heroTitle: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  sheet: {
    flex: 1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  sheetContent: {
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 32,
    gap: 16,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  stepIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {
    flex: 1,
    gap: 4,
  },
  stepTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
  },
  stepBody: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
  },
  divider: {
    height: 1,
  },
  continueButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
    paddingHorizontal: 24,
    paddingVertical: 12,
    marginTop: 16,
  },
  continueText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
});

export default PermissionGuideModal;
