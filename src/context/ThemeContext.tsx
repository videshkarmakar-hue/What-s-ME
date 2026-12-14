import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from 'react';
import { useColorScheme, Appearance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

type ThemeMode = 'light' | 'dark' | 'system';

interface Theme {
  background: string;
  surface: string;
  surfaceVariant: string;
  primary: string;
  primaryDark: string;
  /** Strong brand color (burgundy) used for active fills in both modes. */
  brand: string;
  onBrand: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  outlineVariant: string;
  onSurfaceVariant: string;
  onSurface: string;
  scrim: string;
  text: string;
  textSecondary: string;
  border: string;
  success: string;
  error: string;
  warning: string;
  card: string;
  shadow: string;
  modalBackground: string;
  overlay: string;
}

const lightTheme: Theme = {
  background: '#FCF9F2',
  surface: '#FCF9F2',
  surfaceVariant: '#F9F3E4',
  primary: '#7F011F',
  primaryDark: '#40000B',
  brand: '#7F011F',
  onBrand: '#FFFFFF',
  primaryContainer: '#F5EBD0',
  onPrimaryContainer: '#40000B',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#F9F3E4',
  surfaceContainer: '#F5EBD0',
  surfaceContainerHigh: '#ECE2C7',
  outlineVariant: '#DED3BC',
  onSurfaceVariant: '#5C4D48',
  onSurface: '#251818',
  scrim: '#251818',
  text: '#251818',
  textSecondary: '#5C4D48',
  border: '#DED3BC',
  success: '#1B6E47',
  error: '#BA1A1A',
  warning: '#F59E0B',
  card: '#FFFFFF',
  shadow: 'rgba(37, 24, 24, 0.08)',
  modalBackground: 'rgba(37, 24, 24, 0.9)',
  overlay: 'rgba(37, 24, 24, 0.35)',
};

const darkTheme: Theme = {
  background: '#1C1414',
  surface: '#1C1414',
  surfaceVariant: '#241B1B',
  primary: '#FFB3B4',
  primaryDark: '#680017',
  brand: '#7F011F',
  onBrand: '#FFFFFF',
  primaryContainer: '#7F011F',
  onPrimaryContainer: '#FFEDEC',
  surfaceContainerLowest: '#150E0E',
  surfaceContainerLow: '#241B1B',
  surfaceContainer: '#2D2222',
  surfaceContainerHigh: '#382C2B',
  outlineVariant: '#4C3E3D',
  onSurfaceVariant: '#CFC6AC',
  onSurface: '#F5EBD0',
  scrim: '#000000',
  text: '#F5EBD0',
  textSecondary: '#CFC6AC',
  border: '#4C3E3D',
  success: '#1B6E47',
  error: '#FFB4AB',
  warning: '#F59E0B',
  card: '#241B1B',
  shadow: 'rgba(0, 0, 0, 0.5)',
  modalBackground: 'rgba(0, 0, 0, 0.85)',
  overlay: 'rgba(0, 0, 0, 0.7)',
};

interface ThemeContextType {
  theme: Theme;
  themeMode: ThemeMode;
  isDark: boolean;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const systemTheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');

  const isDark =
    themeMode === 'system' ? systemTheme === 'dark' : themeMode === 'dark';

  const theme = isDark ? darkTheme : lightTheme;

  useEffect(() => {
    loadThemePreference();
  }, []);

  useEffect(() => {
    const subscription = Appearance.addChangeListener(() => {
      // Re-render when system theme changes
    });
    return () => subscription.remove();
  }, []);

  const loadThemePreference = async () => {
    try {
      const saved = await AsyncStorage.getItem('theme_mode');
      if (saved) {
        setThemeModeState(saved as ThemeMode);
      }
    } catch (error) {
      console.error('Failed to load theme preference:', error);
    }
  };

  const setThemeMode = async (mode: ThemeMode) => {
    try {
      await AsyncStorage.setItem('theme_mode', mode);
      setThemeModeState(mode);
    } catch (error) {
      console.error('Failed to save theme preference:', error);
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, themeMode, isDark, setThemeMode }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
};
