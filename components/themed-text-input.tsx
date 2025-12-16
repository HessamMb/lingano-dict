import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

import { useThemeColor } from '@/hooks/use-theme-color';

export type ThemedTextInputProps = TextInputProps & {
  lightColor?: string;
  darkColor?: string;
  lightPlaceholderColor?: string;
  darkPlaceholderColor?: string;
  lightBorderColor?: string;
  darkBorderColor?: string;
  lightBackgroundColor?: string;
  darkBackgroundColor?: string;
};

export function ThemedTextInput({
  style,
  lightColor,
  darkColor,
  lightPlaceholderColor,
  darkPlaceholderColor,
  lightBorderColor,
  darkBorderColor,
  lightBackgroundColor,
  darkBackgroundColor,
  placeholderTextColor,
  ...rest
}: ThemedTextInputProps) {
  const textColor = useThemeColor({ light: lightColor, dark: darkColor }, 'text');
  const placeholderColor = useThemeColor(
    { light: lightPlaceholderColor, dark: darkPlaceholderColor },
    'text'
  );
  // Use icon color as fallback for border, or use provided colors directly
  const defaultBorderColor = useThemeColor({}, 'icon');
  const borderColor = lightBorderColor && darkBorderColor 
    ? (useThemeColor({ light: lightBorderColor, dark: darkBorderColor }, 'icon'))
    : defaultBorderColor;
  const backgroundColor = useThemeColor(
    { light: lightBackgroundColor, dark: darkBackgroundColor },
    'background'
  );

  return (
    <TextInput
      style={[
        styles.input,
        {
          color: textColor,
          borderColor: borderColor,
          backgroundColor: backgroundColor,
        },
        style,
      ]}
      placeholderTextColor={placeholderTextColor || placeholderColor}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    padding: 12,
    borderRadius: 8,
    fontSize: 16,
    minHeight: 44,
  },
});
