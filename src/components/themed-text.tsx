import { StyleSheet, Text, type TextProps } from "react-native";

import { Fonts, ThemeColor, resolveFontStyle } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export type ThemedTextProps = TextProps & {
  type?:
    | "default"
    | "title"
    | "small"
    | "smallBold"
    | "subtitle"
    | "link"
    | "linkPrimary"
    | "code";
  themeColor?: ThemeColor;
};

export function ThemedText({
  style,
  type = "default",
  themeColor,
  ...rest
}: ThemedTextProps) {
  const theme = useTheme();
  const isDisplay = type === "title" || type === "subtitle";
  const resolvedStyle =
    type === "code"
      ? [{ color: theme[themeColor ?? "text"] }, styles.code, style]
      : resolveFontStyle(isDisplay ? "display" : "sans", "500", [
          { color: theme[themeColor ?? "text"] },
          styles[type],
          style,
        ]);

  return <Text style={resolvedStyle} {...rest} />;
}

const styles = StyleSheet.create({
  small: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
  },
  smallBold: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
  },
  default: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "500",
  },
  title: {
    fontSize: 48,
    fontWeight: "600",
    lineHeight: 52,
  },
  subtitle: {
    fontSize: 32,
    lineHeight: 44,
    fontWeight: "600",
  },
  link: {
    lineHeight: 30,
    fontSize: 14,
    fontWeight: "400",
  },
  linkPrimary: {
    lineHeight: 30,
    fontSize: 14,
    fontWeight: "400",
    color: "#3c87f7",
  },
  code: {
    fontFamily: Fonts.mono,
    fontSize: 12,
  },
});
