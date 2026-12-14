import React, { useCallback, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import * as RNLocalize from 'react-native-localize';
import MaterialIcon from 'react-native-vector-icons/MaterialCommunityIcons';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import LinearGradient from 'react-native-linear-gradient';
import { getDefaultDialCode } from '../utils/countryDialCodes';
import { LanguageCode, useLanguage } from '../context/LanguageContext';
import { useFeedback } from '../context/FeedbackContext';
import { useTheme } from '../context/ThemeContext';
import AppInfoScreen from './AppInfoScreen';
import DeveloperCreditScreen from './DeveloperCreditScreen';
import AppUpdateSection from '../components/AppUpdateSection';

interface SettingsScreenProps {
  onClose?: () => void;
  onHelpPress?: () => void;
}

const SettingsScreen: React.FC<SettingsScreenProps> = ({ onClose: _onClose, onHelpPress }) => {
  const { theme, isDark } = useTheme();
  const BG = theme.background;
  const CARD = theme.surfaceContainerLowest;
  const TEXT = theme.onSurface;
  const SECONDARY = theme.onSurfaceVariant;
  const SEPARATOR = theme.outlineVariant;
  const ACCENT = theme.brand;
  const { language, setLanguage, t, options } = useLanguage();
  const { showMessage } = useFeedback();

  const [countryCode, setCountryCode] = useState(() =>
    getDefaultDialCode(RNLocalize.getCountry()),
  );
  const [dmPhone, setDmPhone] = useState('');
  const [dmMessage, setDmMessage] = useState('');
  const [isLanguageModalVisible, setLanguageModalVisible] = useState(false);
  const [isDirectMessageVisible, setDirectMessageVisible] = useState(false);
  const [isAppInfoVisible, setAppInfoVisible] = useState(false);
  const [isDeveloperCreditVisible, setDeveloperCreditVisible] = useState(false);

  const sanitizedCountryCode = useMemo(
    () => countryCode.replace(/[^\d]/g, ''),
    [countryCode],
  );
  const cleanedNumber = useMemo(() => dmPhone.replace(/[^\d]/g, ''), [dmPhone]);
  const fullPhoneNumber = sanitizedCountryCode + cleanedNumber;
  const canSendDirectMessage =
    sanitizedCountryCode.length >= 1 && cleanedNumber.length >= 6;

  const selectedLanguageOption = useMemo(
    () => options.find(option => option.code === language) || options[0],
    [language, options],
  );

  const handleCountryCodeChange = useCallback((value: string) => {
    const digitsOnly = value.replace(/[^\d]/g, '');
    setCountryCode(digitsOnly ? `+${digitsOnly}` : '+');
  }, []);

  const handlePhoneNumberChange = useCallback((value: string) => {
    setDmPhone(value.replace(/[^\d]/g, ''));
  }, []);

  const handleDirectMessage = useCallback(async () => {
    if (!canSendDirectMessage) {
      showMessage({
        title: t('settings.directMessageAlertTitle'),
        message: t('settings.directMessageAlertMessage'),
        type: 'warning',
      });
      return;
    }

    const encodedMessage = encodeURIComponent(dmMessage.trim());
    const nativeUrl = `whatsapp://send?phone=${fullPhoneNumber}&text=${encodedMessage}`;
    const webUrl = `https://wa.me/${fullPhoneNumber}?text=${encodedMessage}`;

    try {
      const supported = await Linking.canOpenURL(nativeUrl);
      await Linking.openURL(supported ? nativeUrl : webUrl);
    } catch {
      showMessage({
        title: t('settings.directMessageAlertTitle'),
        message: t('settings.directMessageWhatsappError'),
        type: 'error',
      });
    }
  }, [canSendDirectMessage, dmMessage, fullPhoneNumber, showMessage, t]);

  const handleLanguageSelect = useCallback(
    (code: LanguageCode) => {
      setLanguage(code);
      setLanguageModalVisible(false);
    },
    [setLanguage],
  );

  return (
    <View style={[styles.screen, { backgroundColor: BG }]}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={BG}
      />

      {/* Header */}
      <View style={[styles.header, { borderBottomColor: SEPARATOR, backgroundColor: BG }]}>
        <Text style={[styles.headerTitle, { color: TEXT }]}>
          {t('settings.title')}
        </Text>
        <TouchableOpacity
          style={[
            styles.headerHelpButton,
            {
              backgroundColor: theme.surfaceContainerLow,
              borderColor: SEPARATOR,
            },
          ]}
          onPress={onHelpPress}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Help"
        >
          <MaterialIcons name="help-outline" size={18} color={SECONDARY} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={styles.grow}
        behavior={Platform.select({ ios: 'padding', android: undefined })}
      >
        <ScrollView contentContainerStyle={styles.content}>
          {/* Profile card */}
          <View
            style={[
              styles.profileCard,
              {
                backgroundColor: theme.primaryContainer,
                borderColor: SEPARATOR,
              },
            ]}
          >
            <LinearGradient
              colors={[theme.primaryContainer, theme.brand]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.avatar}
            >
              <MaterialIcons
                name="bolt"
                size={24}
                color={theme.onBrand}
              />
            </LinearGradient>
            <View style={styles.profileText}>
              <Text
                style={[styles.profileName, { color: theme.onPrimaryContainer }]}
              >
                What&apos;s ME
              </Text>
              <Text style={[styles.profileSubtitle, { color: SECONDARY }]}>
                Status saver
              </Text>
            </View>
          </View>

          {/* General */}
          <Text style={[styles.sectionTitle, { color: SECONDARY }]}>General</Text>
          <View style={[styles.group, { backgroundColor: CARD, borderColor: SEPARATOR }]}>
            <TouchableOpacity
              style={styles.row}
              onPress={() => setDirectMessageVisible(true)}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <View style={styles.rowIcon}>
                <MaterialIcons name="chat-bubble-outline" size={20} color={theme.brand} />
              </View>
              <Text style={[styles.rowLabel, { color: TEXT }]}>
                {t('settings.directMessageButton')}
              </Text>
              <MaterialIcon name="chevron-right" size={20} color={SECONDARY} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.rowLast}
              onPress={() => setLanguageModalVisible(true)}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <View style={styles.rowIcon}>
                <MaterialIcons name="translate" size={20} color={theme.brand} />
              </View>
              <Text style={[styles.rowLabel, { color: TEXT }]}>Language</Text>
              <Text style={[styles.rowValue, { color: SECONDARY }]}>{selectedLanguageOption.label}</Text>
              <MaterialIcon name="chevron-right" size={20} color={SECONDARY} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.sectionTitle, { color: SECONDARY }]}>App Update</Text>
          <AppUpdateSection />

          <Text style={[styles.sectionTitle, { color: SECONDARY }]}>App Info</Text>
          <View style={[styles.group, { backgroundColor: CARD, borderColor: SEPARATOR }]}>
            <TouchableOpacity
              style={styles.rowLast}
              onPress={() => setAppInfoVisible(true)}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <View style={styles.rowIcon}>
                <MaterialIcons name="info-outline" size={20} color={theme.brand} />
              </View>
              <Text style={[styles.rowLabel, { color: TEXT }]}>App Info</Text>
              <MaterialIcon name="chevron-right" size={20} color={SECONDARY} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.sectionTitle, { color: SECONDARY }]}>Developer Credit</Text>
          <View style={[styles.group, { backgroundColor: CARD, borderColor: SEPARATOR }]}>
            <TouchableOpacity
              style={styles.rowLast}
              onPress={() => setDeveloperCreditVisible(true)}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <View style={styles.rowIcon}>
                <MaterialIcons name="person-outline" size={20} color={theme.brand} />
              </View>
              <Text style={[styles.rowLabel, { color: TEXT }]}>Developer Credit</Text>
              <MaterialIcon name="chevron-right" size={20} color={SECONDARY} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.version, { color: SECONDARY }]}>
            {t('settings.versionLabel')}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Language picker */}
      <Modal
        visible={isLanguageModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLanguageModalVisible(false)}
      >
        <TouchableWithoutFeedback
          onPress={() => setLanguageModalVisible(false)}
        >
          <View style={[styles.modalBackdrop, { backgroundColor: theme.modalBackground }]}>
            <TouchableWithoutFeedback>
              <View style={[styles.modalCard, { backgroundColor: CARD, borderColor: SEPARATOR }]}>
                <Text style={[styles.modalTitle, { color: TEXT }]}>
                  {t('settings.languageModalTitle')}
                </Text>
                {options.map(option => {
                  const isSelected = option.code === language;
                  return (
                    <TouchableOpacity
                      key={option.code}
                      style={[styles.modalOption, { borderBottomColor: SEPARATOR }]}
                      onPress={() => handleLanguageSelect(option.code)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.modalOptionText, { color: TEXT }]}>{option.label}</Text>
                      {isSelected && (
                        <MaterialIcon name="check" size={18} color={ACCENT} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Direct message */}
      <Modal
        visible={isDirectMessageVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDirectMessageVisible(false)}
      >
        <TouchableWithoutFeedback
          onPress={() => setDirectMessageVisible(false)}
        >
          <View style={[styles.modalBackdrop, { backgroundColor: theme.modalBackground }]}>
            <TouchableWithoutFeedback>
              <View style={[styles.modalCard, { backgroundColor: CARD, borderColor: SEPARATOR }]}>
                <Text style={[styles.modalTitle, { color: TEXT }]}>
                  {t('settings.directMessageCardSubtitle')}
                </Text>
                <View style={styles.phoneRow}>
                  <TextInput
                    style={[styles.countryInput, { backgroundColor: BG, borderColor: SEPARATOR, color: TEXT }]}
                    value={countryCode}
                    onChangeText={handleCountryCodeChange}
                    placeholder="+00"
                    placeholderTextColor={SECONDARY}
                    keyboardType="phone-pad"
                    maxLength={6}
                  />
                  <TextInput
                    style={[styles.numberInput, { backgroundColor: BG, borderColor: SEPARATOR, color: TEXT }]}
                    value={dmPhone}
                    onChangeText={handlePhoneNumberChange}
                    placeholder={t('settings.directMessageNumberPlaceholder')}
                    placeholderTextColor={SECONDARY}
                    keyboardType="phone-pad"
                    maxLength={15}
                  />
                </View>
                <TextInput
                  style={[styles.messageInput, { backgroundColor: BG, borderColor: SEPARATOR, color: TEXT }]}
                  value={dmMessage}
                  onChangeText={setDmMessage}
                  placeholder={t('settings.directMessageMessagePlaceholder')}
                  placeholderTextColor={SECONDARY}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                />
                <TouchableOpacity
                  style={[styles.modalAction, { backgroundColor: theme.brand }]}
                  onPress={handleDirectMessage}
                  activeOpacity={0.8}
                >
                  <Text style={styles.modalActionText}>
                    {t('settings.directMessageButton')}
                  </Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* App Info */}
      <Modal
        visible={isAppInfoVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setAppInfoVisible(false)}
      >
        <AppInfoScreen onClose={() => setAppInfoVisible(false)} />
      </Modal>

      {/* Developer Credit */}
      <Modal
        visible={isDeveloperCreditVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setDeveloperCreditVisible(false)}
      >
        <DeveloperCreditScreen
          onClose={() => setDeveloperCreditVisible(false)}
        />
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FCF9F2',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  headerHelpButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  grow: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 32,
    gap: 24,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileText: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
  },
  profileSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
    textTransform: 'uppercase',
    marginLeft: 4,
  },
  group: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    marginTop: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  rowLast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  rowIcon: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
  },
  rowValue: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    marginRight: 8,
  },
  version: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 8,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DED3BC',
    padding: 20,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 16,
    textAlign: 'center',
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#DED3BC',
  },
  modalOptionText: {
    fontSize: 15,
  },
  phoneRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  countryInput: {
    width: 84,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DED3BC',
    backgroundColor: '#FCF9F2',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  numberInput: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DED3BC',
    backgroundColor: '#FCF9F2',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  messageInput: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DED3BC',
    backgroundColor: '#FCF9F2',
    padding: 12,
    fontSize: 15,
    minHeight: 80,
  },
  modalAction: {
    marginTop: 16,
    borderRadius: 10,
    backgroundColor: '#7F011F',
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalActionText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
});

export default SettingsScreen;
