import React from 'react';
import {
  Text as RNText,
  TextInput as RNTextInput,
  TextInputProps,
  TextProps,
  StyleSheet,
} from 'react-native';
import { Colors, resolveFontStyle } from '@/constants/theme';

interface TypographyProps extends TextProps {
  children: React.ReactNode;
  color?: string;
}

/**
 * Drop-in Inter-backed Text replacement that translates `fontWeight` and `fontStyle`
 * overrides into exact static Inter font faces for iOS, Android, and Web.
 */
export function Text({ style, ...props }: TextProps) {
  return <RNText style={resolveFontStyle('sans', '400', style)} {...props} />;
}

/**
 * Drop-in Plus Jakarta Sans-backed Text for display/heading/brand elements outside
 * the semantic Display/Title/Heading primitives.
 */
export function DisplayText({ style, ...props }: TextProps) {
  return <RNText style={resolveFontStyle('display', '700', style)} {...props} />;
}

/**
 * Drop-in Inter-backed TextInput replacement that resolves `fontWeight` into
 * static Inter font faces across native and web.
 */
export const TextInput = React.forwardRef<
  React.ComponentRef<typeof RNTextInput>,
  TextInputProps
>(function TextInput({ style, ...props }, ref) {
  return <RNTextInput ref={ref} style={resolveFontStyle('sans', '400', style)} {...props} />;
});

export function Display({ children, style, color, ...props }: TypographyProps) {
  return (
    <RNText
      style={resolveFontStyle('display', '800', [styles.display, color ? { color } : undefined, style])}
      {...props}>
      {children}
    </RNText>
  );
}

export function Title({ children, style, color, ...props }: TypographyProps) {
  return (
    <RNText
      style={resolveFontStyle('display', '800', [styles.title, color ? { color } : undefined, style])}
      {...props}>
      {children}
    </RNText>
  );
}

export function Heading({ children, style, color, ...props }: TypographyProps) {
  return (
    <RNText
      style={resolveFontStyle('display', '700', [styles.heading, color ? { color } : undefined, style])}
      {...props}>
      {children}
    </RNText>
  );
}

export function Body({ children, style, color, ...props }: TypographyProps) {
  return (
    <RNText
      style={resolveFontStyle('sans', '400', [styles.body, color ? { color } : undefined, style])}
      {...props}>
      {children}
    </RNText>
  );
}

export function Caption({ children, style, color, ...props }: TypographyProps) {
  return (
    <RNText
      style={resolveFontStyle('sans', '600', [styles.caption, color ? { color } : undefined, style])}
      {...props}>
      {children}
    </RNText>
  );
}

export function Label({ children, style, color, ...props }: TypographyProps) {
  return (
    <RNText
      style={resolveFontStyle('sans', '700', [styles.label, color ? { color } : undefined, style])}
      {...props}>
      {children}
    </RNText>
  );
}

const styles = StyleSheet.create({
  display: {
    fontSize: 32,
    letterSpacing: -1,
    lineHeight: 36,
    color: Colors.light.text,
  },
  title: {
    fontSize: 22,
    letterSpacing: -0.5,
    lineHeight: 28,
    color: Colors.light.text,
  },
  heading: {
    fontSize: 18,
    letterSpacing: -0.3,
    lineHeight: 24,
    color: Colors.light.text,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
    color: Colors.light.textSecondary,
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    color: Colors.light.textSecondary,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
    color: Colors.light.text,
  },
});
