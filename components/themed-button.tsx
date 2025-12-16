import { StyleSheet, TouchableOpacity, type TouchableOpacityProps } from 'react-native';

import { useThemeColor } from '@/hooks/use-theme-color';
import { ThemedText } from './themed-text';

export type ThemedButtonProps = TouchableOpacityProps & {
  title: string;
  lightColor?: string;
  darkColor?: string;
  lightBackgroundColor?: string;
  darkBackgroundColor?: string;
  lightBorderColor?: string;
  darkBorderColor?: string;
  variant?: 'default' | 'primary' | 'secondary' | 'outline';
};

export function ThemedButton({
  title,
  style,
  lightColor,
  darkColor,
  lightBackgroundColor,
  darkBackgroundColor,
  lightBorderColor,
  darkBorderColor,
  variant = 'default',
  disabled,
  ...rest
}: ThemedButtonProps) {
  const textColor = useThemeColor({ light: lightColor, dark: darkColor }, 'text');
  const backgroundColor = useThemeColor(
    { light: lightBackgroundColor, dark: darkBackgroundColor },
    'background'
  );
  const tintColor = useThemeColor({}, 'tint');
  const defaultBorderColor = useThemeColor({}, 'icon');
  const customBorderColor = useThemeColor(
    { light: lightBorderColor, dark: darkBorderColor },
    'icon'
  );
  const iconColor = useThemeColor({}, 'icon');
  const backgroundThemeColor = useThemeColor({}, 'background');

  // Determine colors based on variant (using already-called hook values)
  let buttonBackgroundColor = backgroundColor;
  let buttonTextColor = textColor;
  let buttonBorderColor = lightBorderColor && darkBorderColor 
    ? customBorderColor
    : defaultBorderColor;
  let buttonBorderWidth = 0;

  if (variant === 'primary') {
    buttonBackgroundColor = tintColor;
    buttonTextColor = '#fff';
  } else if (variant === 'secondary') {
    buttonBackgroundColor = iconColor;
    buttonTextColor = '#fff';
  } else if (variant === 'outline') {
    buttonBackgroundColor = 'transparent';
    buttonTextColor = tintColor;
    buttonBorderColor = tintColor;
    buttonBorderWidth = 1;
  }

  // Apply disabled state (using already-called hook values)
  if (disabled) {
    buttonBackgroundColor = iconColor;
    buttonTextColor = backgroundThemeColor;
    if (variant === 'outline') {
      buttonBorderColor = iconColor;
    }
  }

  return (
    <TouchableOpacity
      style={[
        styles.button,
        {
          backgroundColor: buttonBackgroundColor,
          borderColor: buttonBorderColor,
          borderWidth: buttonBorderWidth,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
      disabled={disabled}
      activeOpacity={0.7}
      {...rest}
    >
      <ThemedText
        style={[
          styles.buttonText,
          { color: buttonTextColor },
          variant === 'primary' && styles.primaryText,
          variant === 'secondary' && styles.secondaryText,
          variant === 'outline' && styles.outlineText,
        ]}
      >
        {title}
      </ThemedText>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  primaryText: {
    color: '#fff',
  },
  secondaryText: {
    color: '#fff',
  },
  outlineText: {
    fontWeight: '500',
  },
});
