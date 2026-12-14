/**
 * What's ME — WhatsApp Status Downloader
 * Burgundy / warm-cream design with swipeable Images / Videos tabs.
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Alert,
  Animated,
  AppState,
  AppStateStatus,
  BackHandler,
  Dimensions,
  Easing,
  Linking,
  PanResponder,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MaterialIcon from 'react-native-vector-icons/MaterialIcons';
import LinearGradient from 'react-native-linear-gradient';
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import StatusListScreen from './src/screens/StatusListScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { LanguageProvider, useLanguage } from './src/context/LanguageContext';
import { FeedbackProvider } from './src/context/FeedbackContext';
import AppUpdateProvider from './src/context/AppUpdateContext';

type TabType = 'status' | 'saved' | 'settings';
type MediaType = 'images' | 'videos';

const { width } = Dimensions.get('window');
const SWIPE_THRESHOLD = width * 0.2;
// Segmented control: page margin 24 each side, 4px padding inside the pill.
const TAB_SEGMENT_WIDTH = (width - 48 - 8) / 2;
const NAV_WIDTH = Math.min(width - 48, 420);
const NAV_ITEM_ACTIVE = NAV_WIDTH * 0.5;
const NAV_ITEM_IDLE = NAV_WIDTH * 0.25;
const SLIDE_DURATION = 340;

function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <LanguageProvider>
          <FeedbackProvider>
            <AppUpdateProvider>
              <AppContent />
            </AppUpdateProvider>
          </FeedbackProvider>
        </LanguageProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function AppContent() {
  const [activeTab, setActiveTab] = useState<TabType>('status');
  const [activeMedia, setActiveMedia] = useState<MediaType>('images');
  const [reloadTick, setReloadTick] = useState<number>(Date.now());
  const [mediaBadgeCount, setMediaBadgeCount] = useState(0);
  const activeMediaRef = useRef<MediaType>(activeMedia);
  const mediaProgress = useRef(
    new Animated.Value(activeMedia === 'images' ? 1 : 0),
  ).current;
  const isAnimating = useRef(false);
  const insets = useSafeAreaInsets();
  const lastPrimaryTabRef = useRef<TabType>('status');
  const { theme, isDark } = useTheme();
  const { t } = useLanguage();

  const navIndex =
    activeTab === 'status' ? 0 : activeTab === 'saved' ? 1 : 2;
  const navProgress = useRef(new Animated.Value(navIndex)).current;

  useEffect(() => {
    Animated.timing(navProgress, {
      toValue: navIndex,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [navIndex, navProgress]);

  const navItemWidth = (index: number) =>
    navProgress.interpolate({
      inputRange: [0, 1, 2],
      outputRange: [
        index === 0 ? NAV_ITEM_ACTIVE : NAV_ITEM_IDLE,
        index === 1 ? NAV_ITEM_ACTIVE : NAV_ITEM_IDLE,
        index === 2 ? NAV_ITEM_ACTIVE : NAV_ITEM_IDLE,
      ],
    });
  const navItemOpacity = (index: number) =>
    navProgress.interpolate({
      inputRange: [0, 1, 2],
      outputRange: [
        index === 0 ? 1 : 0,
        index === 1 ? 1 : 0,
        index === 2 ? 1 : 0,
      ],
    });
  const navLabelWidth = (index: number) =>
    navProgress.interpolate({
      inputRange: [0, 1, 2],
      outputRange: [
        index === 0 ? 80 : 0,
        index === 1 ? 110 : 0,
        index === 2 ? 132 : 0,
      ],
    });
  const navLabelMargin = (index: number) =>
    navProgress.interpolate({
      inputRange: [0, 1, 2],
      outputRange: [
        index === 0 ? 10 : 0,
        index === 1 ? 10 : 0,
        index === 2 ? 10 : 0,
      ],
    });

  const navItems: { label: string; icon: string; tab: TabType }[] = [
    { label: 'Home', icon: 'home', tab: 'status' },
    { label: 'Saved', icon: 'bookmark', tab: 'saved' },
    { label: 'Settings', icon: 'settings', tab: 'settings' },
  ];

  const imagesLabelColor = mediaProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [theme.onSurfaceVariant, theme.onBrand],
  });
  const videosLabelColor = mediaProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [theme.onBrand, theme.onSurfaceVariant],
  });
  const tabIndicatorTranslate = mediaProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [TAB_SEGMENT_WIDTH, 0],
  });

  const contentTranslateX = useMemo(
    () =>
      mediaProgress.interpolate({
        inputRange: [0, 1],
        outputRange: [-width, 0],
      }),
    [mediaProgress],
  );
  const imagePointerEvents = activeMedia === 'images' ? 'auto' : 'none';
  const videoPointerEvents = activeMedia === 'videos' ? 'auto' : 'none';

  useEffect(() => {
    activeMediaRef.current = activeMedia;
  }, [activeMedia]);

  useEffect(() => {
    if (activeTab === 'status' || activeTab === 'saved') {
      lastPrimaryTabRef.current = activeTab;
    }
  }, [activeTab]);


  const animateProgressTo = (value: number, onComplete?: () => void) => {
    mediaProgress.stopAnimation();
    isAnimating.current = true;
    Animated.timing(mediaProgress, {
      toValue: value,
      duration: SLIDE_DURATION,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start(() => {
      isAnimating.current = false;
      if (onComplete) {
        onComplete();
      }
    });
  };

  const shouldCaptureHorizontalSwipe = (gestureState: {
    dx: number;
    dy: number;
  }) => {
    const { dx, dy } = gestureState;
    const currentMedia = activeMediaRef.current;
    if (Math.abs(dx) <= 10 || Math.abs(dy) > Math.abs(dx) * 0.5) {
      return false;
    }
    if (dx < 0 && currentMedia === 'images') {
      return true;
    }
    if (dx > 0 && currentMedia === 'videos') {
      return true;
    }
    return false;
  };

  const animateMediaChange = (nextMedia: MediaType) => {
    if (nextMedia === activeMediaRef.current || isAnimating.current) {
      return;
    }
    activeMediaRef.current = nextMedia;
    setActiveMedia(nextMedia);
    animateProgressTo(nextMedia === 'images' ? 1 : 0);
  };

  const handleMediaTabPress = (target: MediaType) => {
    animateMediaChange(target);
  };

  const openWhatsApp = async () => {
    try {
      const appScheme = 'whatsapp://app';
      const canOpenApp = await Linking.canOpenURL(appScheme);
      if (canOpenApp) {
        await Linking.openURL(appScheme);
        return;
      }
      const composeScheme = 'whatsapp://send?text=%20';
      const canOpenCompose = await Linking.canOpenURL(composeScheme);
      if (canOpenCompose) {
        await Linking.openURL(composeScheme);
        return;
      }
      const playStoreUrl = 'market://details?id=com.whatsapp';
      const canOpenStore = await Linking.canOpenURL(playStoreUrl);
      if (canOpenStore) {
        await Linking.openURL(playStoreUrl);
        return;
      }
      Alert.alert('WhatsApp not found', 'Please install WhatsApp to continue.');
    } catch {
      Alert.alert('Error', 'Unable to open WhatsApp.');
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) =>
        shouldCaptureHorizontalSwipe(gestureState),
      onMoveShouldSetPanResponderCapture: (_, gestureState) =>
        shouldCaptureHorizontalSwipe(gestureState),
      onPanResponderGrant: () => {
        if (isAnimating.current) {
          mediaProgress.stopAnimation(() => {
            isAnimating.current = false;
          });
        }
      },
      onPanResponderMove: (_, gestureState) => {
        if (isAnimating.current) return;
        const { dx } = gestureState;
        const currentMedia = activeMediaRef.current;
        if (currentMedia === 'images' && dx < 0) {
          const progress = Math.min(Math.abs(dx) / width, 1);
          mediaProgress.setValue(Math.max(1 - progress, 0));
        }
        if (currentMedia === 'videos' && dx > 0) {
          const progress = Math.min(Math.abs(dx) / width, 1);
          mediaProgress.setValue(Math.min(progress, 1));
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (isAnimating.current) return;
        const { dx, vx } = gestureState;
        const currentMedia = activeMediaRef.current;
        const shouldSwipe =
          Math.abs(dx) > SWIPE_THRESHOLD || Math.abs(vx) > 0.5;
        if (shouldSwipe) {
          if (dx < 0 && currentMedia === 'images') {
            animateMediaChange('videos');
            return;
          }
          if (dx > 0 && currentMedia === 'videos') {
            animateMediaChange('images');
            return;
          }
        }
        animateProgressTo(currentMedia === 'images' ? 1 : 0);
      },
      onPanResponderTerminate: () => {
        animateProgressTo(activeMediaRef.current === 'images' ? 1 : 0);
      },
    }),
  ).current;

  useEffect(() => {
    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        setReloadTick(Date.now());
      }
    };
    const subscription = AppState.addEventListener(
      'change',
      handleAppStateChange,
    );
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const onBackPress = () => {
      if (activeTab === 'settings') {
        setActiveTab(lastPrimaryTabRef.current);
        return true;
      }
      return false;
    };
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      onBackPress,
    );
    return () => subscription.remove();
  }, [activeTab]);

  const mediaTabs = (
    <View
      style={[
        styles.mediaTabs,
        {
          backgroundColor: theme.surfaceContainerLow,
          borderColor: theme.outlineVariant,
        },
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.tabIndicator,
          {
            width: TAB_SEGMENT_WIDTH,
            backgroundColor: theme.brand,
            transform: [{ translateX: tabIndicatorTranslate }],
          },
        ]}
      />
      <TouchableOpacity
        style={styles.mediaTab}
        onPress={() => handleMediaTabPress('images')}
        accessibilityRole="tab"
        accessibilityState={{ selected: activeMedia === 'images' }}
        accessibilityLabel={t('tabs.imagesAccessibility')}
      >
        <MaterialIcon
          name="image"
          size={16}
          color={
            activeMedia === 'images' ? theme.onBrand : theme.onSurfaceVariant
          }
          style={styles.tabIcon}
        />
        <Animated.Text
          style={[styles.mediaTabText, { color: imagesLabelColor }]}
        >
          {t('tabs.images')}
        </Animated.Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.mediaTab}
        onPress={() => handleMediaTabPress('videos')}
        accessibilityRole="tab"
        accessibilityState={{ selected: activeMedia === 'videos' }}
        accessibilityLabel={t('tabs.videosAccessibility')}
      >
        <MaterialIcon
          name="videocam"
          size={16}
          color={
            activeMedia === 'videos' ? theme.onBrand : theme.onSurfaceVariant
          }
          style={styles.tabIcon}
        />
        <Animated.Text
          style={[styles.mediaTabText, { color: videosLabelColor }]}
        >
          {t('tabs.videos')}
        </Animated.Text>
        {activeTab !== 'saved' && mediaBadgeCount > 0 && (
          <View
            style={[
              styles.tabBadge,
              {
                backgroundColor:
                  activeMedia === 'videos'
                    ? theme.primaryContainer
                    : theme.primaryContainer,
              },
            ]}
          >
            <Text
              style={[
                styles.tabBadgeText,
                { color: theme.onPrimaryContainer },
              ]}
            >
              {mediaBadgeCount}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={['top']}
    >
      <StatusBar
        backgroundColor={theme.background}
        barStyle={isDark ? 'light-content' : 'dark-content'}
        translucent={false}
      />
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        {(activeTab === 'status' || activeTab === 'saved') && (
          <View
            style={[
              styles.header,
              { borderBottomColor: theme.outlineVariant },
              activeTab === 'saved' && styles.headerSaved,
            ]}
          >
            {activeTab === 'saved' ? (
              <View style={styles.headerRow}>
                <Text
                  style={[styles.headerTitleSaved, { color: theme.onSurface }]}
                >
                  Saved
                </Text>
                <TouchableOpacity
                  style={[
                    styles.headerActionButton,
                    {
                      backgroundColor: theme.surfaceContainerLow,
                      borderColor: theme.outlineVariant,
                    },
                  ]}
                  onPress={() => setReloadTick(Date.now())}
                  accessibilityRole="button"
                  accessibilityLabel="Help"
                >
                  <MaterialIcon
                    name="help-outline"
                    size={18}
                    color={theme.onSurfaceVariant}
                  />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.headerRow}>
                <View style={styles.headerLeft}>
                  <LinearGradient
                    colors={[theme.primaryContainer, theme.brand]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.logoBadge}
                  >
                    <MaterialIcon name="bolt" size={18} color={theme.onBrand} />
                  </LinearGradient>
                  <Text
                    style={[styles.headerTitle, { color: theme.onSurface }]}
                  >
                    What&apos;s ME
                  </Text>
                </View>
                <View style={styles.headerActions}>
                  <TouchableOpacity
                    style={[
                      styles.headerActionButton,
                      {
                        backgroundColor: theme.surfaceContainerLow,
                        borderColor: theme.outlineVariant,
                      },
                    ]}
                    onPress={openWhatsApp}
                    accessibilityRole="button"
                    accessibilityLabel="Send feedback"
                  >
                    <MaterialIcon
                      name="chat-bubble-outline"
                      size={18}
                      color={theme.onSurfaceVariant}
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.headerActionButton,
                      {
                        backgroundColor: theme.surfaceContainerLow,
                        borderColor: theme.outlineVariant,
                      },
                    ]}
                    onPress={() => setReloadTick(Date.now())}
                    accessibilityRole="button"
                    accessibilityLabel="Help"
                  >
                    <MaterialIcon
                      name="help-outline"
                      size={18}
                      color={theme.onSurfaceVariant}
                    />
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        )}

        {activeTab !== 'settings' && (
          <>
            <View style={styles.mediaTabsWrap}>{mediaTabs}</View>
            <View style={styles.content} {...panResponder.panHandlers}>
              <Animated.View
                style={[
                  styles.contentSlider,
                  { transform: [{ translateX: contentTranslateX }] },
                ]}
              >
                <View
                  pointerEvents={imagePointerEvents}
                  style={styles.contentPage}
                >
                  <StatusListScreen
                    type="whatsapp"
                    mediaFilter="images"
                    activeTab={activeTab === 'saved' ? 'saved' : 'status'}
                    reloadSignal={reloadTick}
                    onBrowseRecent={() => {
                      setActiveTab('status');
                      animateMediaChange('images');
                    }}
                  />
                </View>
                <View
                  pointerEvents={videoPointerEvents}
                  style={styles.contentPage}
                >
                  <StatusListScreen
                    type="whatsapp"
                    mediaFilter="videos"
                    activeTab={activeTab === 'saved' ? 'saved' : 'status'}
                    reloadSignal={reloadTick}
                    onCountChange={setMediaBadgeCount}
                    onBrowseRecent={() => {
                      setActiveTab('status');
                      animateMediaChange('videos');
                    }}
                  />
                </View>
              </Animated.View>
            </View>
          </>
        )}

        {activeTab === 'settings' && (
          <View style={styles.contentStandalone}>
            <SettingsScreen
              onClose={() => setActiveTab(lastPrimaryTabRef.current)}
            />
          </View>
        )}

        <View
          style={[
            styles.bottomNav,
            { paddingBottom: Math.max(insets.bottom, 12) },
          ]}
        >
          <View
            style={[
              styles.navTrack,
              {
                backgroundColor: theme.surfaceContainerLowest,
                borderColor: theme.outlineVariant,
              },
            ]}
          >
            {navItems.map((item, index) => {
              const selected = activeTab === item.tab;
              return (
                <Animated.View
                  key={item.label}
                  style={[styles.navItem, { width: navItemWidth(index) }]}
                >
                  <Animated.View
                    style={[
                      styles.navActiveFill,
                      {
                        opacity: navItemOpacity(index),
                        backgroundColor: theme.primaryContainer,
                      },
                    ]}
                  />
                  <TouchableOpacity
                    style={styles.navItemPress}
                    onPress={() => setActiveTab(item.tab)}
                    activeOpacity={1}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    accessibilityLabel={item.label}
                  >
                    <MaterialIcon
                      name={selected ? item.icon : item.icon}
                      size={20}
                      color={
                        selected
                          ? theme.onPrimaryContainer
                          : theme.onSurfaceVariant
                      }
                    />
                    <Animated.View
                      style={[
                        styles.navLabel,
                        {
                          opacity: navItemOpacity(index),
                          width: navLabelWidth(index),
                          marginLeft: navLabelMargin(index),
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.navText,
                          { color: theme.onPrimaryContainer },
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Animated.View>
                  </TouchableOpacity>
                </Animated.View>
              );
            })}
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerSaved: {
    paddingTop: 20,
    paddingBottom: 8,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  headerTitleSaved: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerActionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mediaTabsWrap: {
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  mediaTabs: {
    flexDirection: 'row',
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: 999,
    padding: 4,
  },
  mediaTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    borderRadius: 999,
  },
  tabIcon: {
    marginRight: 4,
  },
  mediaTabText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  tabIndicator: {
    position: 'absolute',
    top: 4,
    left: 4,
    height: 36,
    borderRadius: 999,
    pointerEvents: 'none',
  },
  tabBadge: {
    marginLeft: 6,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 1,
  },
  tabBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  content: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  contentStandalone: {
    flex: 1,
  },
  contentSlider: {
    flexDirection: 'row',
    flex: 1,
    width: width * 2,
    height: '100%',
  },
  contentPage: {
    width,
    height: '100%',
  },
  bottomNav: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 16,
    paddingHorizontal: 24,
  },
  navTrack: {
    width: NAV_WIDTH,
    height: 52,
    borderRadius: 999,
    flexDirection: 'row',
    borderWidth: 1,
    padding: 4,
    overflow: 'hidden',
  },
  navItem: {
    height: '100%',
    justifyContent: 'center',
  },
  navActiveFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 999,
  },
  navItemPress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  navLabel: {
    overflow: 'hidden',
    justifyContent: 'center',
  },
  navText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
});

export default App;
