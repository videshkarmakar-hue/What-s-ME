import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  Dimensions,
  Easing,
  Image,
  Linking,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import MaterialIcon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useTheme } from '../context/ThemeContext';

const { width } = Dimensions.get('window');
const CARD_WIDTH = Math.min(width - 40, 360);

const PHOTO_URL =
  'https://cdn.phototourl.com/member/2026-11-17-5a49e987-e682-44a4-be07-82fb958b4929.png';

const socialLinks = [
  {
    label: 'Website',
    value: 'videshkarmakarlive.vercel.app',
    url: 'https://videshkarmakarlive.vercel.app/',
    icon: 'web',
  },
  {
    label: 'Spotify',
    value: 'Videsh Karmakar',
    url: 'https://open.spotify.com/artist/2eJEzi0mzJB60zVJf0OjWP',
    icon: 'spotify',
  },
  {
    label: 'Instagram',
    value: '@code.red_videsh',
    url: 'https://www.instagram.com/code.red_videsh/',
    icon: 'instagram',
  },
  {
    label: 'YouTube',
    value: '@videshkarmakar2000',
    url: 'https://www.youtube.com/@videshkarmakar2000',
    icon: 'youtube',
  },
  {
    label: 'Facebook',
    value: 'gfx.videsh',
    url: 'https://www.facebook.com/gfx.videsh',
    icon: 'facebook',
  },
];

interface DeveloperCreditPopupProps {
  onClose: () => void;
}

const DeveloperCreditPopup: React.FC<DeveloperCreditPopupProps> = ({
  onClose,
}) => {
  const { theme, isDark } = useTheme();
  const [reducedMotion, setReducedMotion] = useState(false);
  const scrim = useRef(new Animated.Value(0)).current;
  const card = useRef(new Animated.Value(0)).current;
  const slotValues = useRef(
    socialLinks.map(() => new Animated.Value(0)),
  ).current;
  const closingRef = useRef(false);

  const close = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;

    if (reducedMotion) {
      onClose();
      return;
    }

    Animated.parallel([
      Animated.timing(card, {
        toValue: 0,
        duration: 160,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(scrim, {
        toValue: 0,
        duration: 160,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(onClose);
  }, [card, onClose, reducedMotion, scrim]);

  useEffect(() => {
    let cancelled = false;

    AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (cancelled) return;
      if (enabled) {
        setReducedMotion(true);
        scrim.setValue(1);
        card.setValue(1);
        slotValues.forEach(value => value.setValue(1));
        return;
      }

      Animated.parallel([
        Animated.timing(scrim, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.spring(card, {
          toValue: 1,
          damping: 18,
          stiffness: 220,
          mass: 0.85,
          useNativeDriver: true,
        }),
        ...slotValues.map((value, index) =>
          Animated.spring(value, {
            toValue: 1,
            delay: 120 + index * 60,
            damping: 16,
            stiffness: 200,
            mass: 0.7,
            useNativeDriver: true,
          }),
        ),
      ]).start();
    });

    return () => {
      cancelled = true;
    };
  }, [card, scrim, slotValues]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        close();
        return true;
      },
    );
    return () => subscription.remove();
  }, [close]);

  const cardOpacity = card.interpolate({
    inputRange: [0, 0.5],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const cardTranslateY = card.interpolate({
    inputRange: [0, 1],
    outputRange: [24, 0],
  });
  const cardScale = card.interpolate({
    inputRange: [0, 1],
    outputRange: [0.94, 1],
  });

  const shadowColor = isDark ? 'rgba(0, 0, 0, 0.6)' : 'rgba(37, 24, 24, 0.18)';

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={close}
    >
      <View style={styles.root}>
        <TouchableWithoutFeedback onPress={close} accessible={false}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              styles.scrim,
              { backgroundColor: theme.scrim, opacity: scrim },
            ]}
          />
        </TouchableWithoutFeedback>

        <View style={styles.center}>
          <Animated.View
            accessibilityViewIsModal
            importantForAccessibility="yes"
            accessibilityLabel="Developer credits"
            style={[
              styles.card,
              {
                width: CARD_WIDTH,
                backgroundColor: theme.surfaceContainerLowest,
                borderColor: theme.outlineVariant,
                shadowColor,
                opacity: cardOpacity,
                transform: [
                  { translateY: cardTranslateY },
                  { scale: cardScale },
                ],
              },
            ]}
          >
            {/* Avatar */}
            <View style={styles.hero}>
              <View
                style={[
                  styles.avatarRing,
                  {
                    borderColor: theme.primaryContainer,
                    backgroundColor: theme.primaryContainer,
                  },
                ]}
              >
                <Image
                  source={{ uri: PHOTO_URL }}
                  style={styles.avatar}
                  resizeMode="cover"
                />
              </View>
              <Text style={[styles.message, { color: theme.onSurface }]}>
                Thank you for being a part of this journey. Your support
                motivates me to do even better!
              </Text>
              <Text
                style={[styles.signature, { color: theme.onSurfaceVariant }]}
              >
                — VIDESH KARMAKAR
              </Text>
            </View>

            <View
              style={[styles.divider, { backgroundColor: theme.outlineVariant }]}
            />

            <Text style={[styles.sectionLabel, { color: theme.onSurfaceVariant }]}>
              Connect Me
            </Text>

            <View style={styles.slots}>
              {socialLinks.map((item, index) => {
                const slot = slotValues[index];
                const slotOpacity = slot.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
                });
                const slotTranslateY = slot.interpolate({
                  inputRange: [0, 1],
                  outputRange: [18, 0],
                });
                const slotRotateX = slot.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['80deg', '0deg'],
                });
                const slotScale = slot.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.9, 1],
                });

                return (
                  <Animated.View
                    key={item.label}
                    style={{
                      opacity: slotOpacity,
                      transform: [
                        { perspective: 700 },
                        { rotateX: slotRotateX },
                        { translateY: slotTranslateY },
                        { scale: slotScale },
                      ],
                    }}
                  >
                    <TouchableOpacity
                      style={[
                        styles.slot,
                        {
                          backgroundColor: theme.surfaceContainerLow,
                          borderColor: theme.outlineVariant,
                        },
                      ]}
                      onPress={() => {
                        Linking.openURL(item.url).catch(() => undefined);
                      }}
                      activeOpacity={0.75}
                      accessibilityRole="link"
                      accessibilityLabel={`${item.label}: ${item.value}`}
                    >
                      <LinearGradient
                        colors={[theme.brand, theme.primaryDark]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.slotIcon}
                      >
                        <MaterialIcon
                          name={item.icon}
                          size={17}
                          color={theme.onBrand}
                        />
                      </LinearGradient>
                      <View style={styles.slotText}>
                        <Text style={[styles.slotLabel, { color: theme.onSurface }]}>
                          {item.label}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.slotValue,
                            { color: theme.onSurfaceVariant },
                          ]}
                        >
                          {item.value}
                        </Text>
                      </View>
                      <MaterialIcon
                        name="arrow-up-right"
                        size={16}
                        color={theme.onSurfaceVariant}
                      />
                    </TouchableOpacity>
                  </Animated.View>
                );
              })}
            </View>

            <TouchableOpacity
              style={[
                styles.closeButton,
                { backgroundColor: theme.primaryContainer },
              ]}
              onPress={close}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Close developer credits"
            >
              <Text
                style={[
                  styles.closeText,
                  { color: theme.onPrimaryContainer },
                ]}
              >
                Close
              </Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrim: {
    opacity: 0,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    shadowOpacity: 1,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 14 },
    elevation: 16,
    overflow: 'hidden',
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 20,
  },
  hero: {
    alignItems: 'center',
  },
  avatarRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    overflow: 'hidden',
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  message: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '600',
    letterSpacing: -0.15,
    textAlign: 'center',
  },
  signature: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '700',
    letterSpacing: 0.4,
    textAlign: 'center',
    marginTop: 10,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 18,
  },
  sectionLabel: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 12,
  },
  slots: {
    gap: 8,
  },
  slot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 54,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  slotIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotText: {
    flex: 1,
  },
  slotLabel: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
  },
  slotValue: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
    marginTop: 1,
  },
  closeButton: {
    alignSelf: 'center',
    minWidth: 104,
    borderRadius: 999,
    paddingHorizontal: 22,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  closeText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
  },
});

export default DeveloperCreditPopup;
