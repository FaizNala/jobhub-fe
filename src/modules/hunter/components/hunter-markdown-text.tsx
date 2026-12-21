import React, { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ImageStyle,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { Check, Copy } from 'lucide-react-native';
import {
  Renderer,
  useMarkdown,
  type MarkedStyles,
  type RendererInterface,
  type useMarkdownHookOptions,
} from 'react-native-marked';
import { Colors, Fonts, Radius, resolveFontStyle } from '@/constants/theme';
import { copyTextToClipboard } from '../hunter-clipboard.utils';
import { normalizeStreamingMarkdown, sanitizeMarkdownUrl } from '../hunter-markdown.utils';

interface HunterMarkdownTextProps {
  content: string;
  isStreaming?: boolean;
}

interface TextElementProps {
  style?: StyleProp<TextStyle>;
  children?: ReactNode;
}

function openSafeMarkdownUrl(url: string): void {
  if (url.startsWith('mailto:')) {
    Linking.openURL(url).catch(() => {});
    return;
  }
  void WebBrowser.openBrowserAsync(url);
}

function styleTableNodes(nodes: ReactNode[], overrideStyle: TextStyle): ReactNode[] {
  return nodes.map((node, index) => {
    if (typeof node === 'string' || typeof node === 'number') {
      return (
        <Text key={`txt-${index}`} style={overrideStyle}>
          {node}
        </Text>
      );
    }

    if (!React.isValidElement<TextElementProps>(node)) {
      return node;
    }

    const flattened = StyleSheet.flatten(node.props.style) as TextStyle | undefined;
    if (flattened?.fontFamily === Fonts.mono) {
      return node;
    }

    const nextChildren = Array.isArray(node.props.children)
      ? styleTableNodes(node.props.children, overrideStyle)
      : node.props.children;

    return React.cloneElement(node, {
      style: [node.props.style, overrideStyle],
      children: nextChildren,
    });
  });
}

function getColumnFlex(colIndex: number, colCount: number): number {
  if (colCount === 2) {
    return colIndex === 0 ? 0.78 : 1.22;
  }
  if (colCount === 3) {
    return colIndex === 0 ? 0.68 : 1.16;
  }
  return 1;
}

function ResponsiveMarkdownTable({
  header,
  rows,
}: {
  header: ReactNode[][];
  rows: ReactNode[][][];
}) {
  const [containerWidth, setContainerWidth] = useState(0);
  const colCount = Math.max(header.length, 1);
  const minColWidth = colCount <= 2 ? 120 : colCount === 3 ? 96 : 116;
  const minTableWidth = colCount * minColWidth;
  const needsScroll = containerWidth > 0 && containerWidth < minTableWidth;

  const tableWidthStyle =
    containerWidth > 0 ? { width: Math.max(containerWidth, minTableWidth) } : localStyles.tableInner;

  return (
    <View
      style={localStyles.tableOuter}
      onLayout={event => {
        const nextWidth = Math.floor(event.nativeEvent.layout.width);
        if (nextWidth > 0 && Math.abs(nextWidth - containerWidth) >= 2) {
          setContainerWidth(nextWidth);
        }
      }}
    >
      <ScrollView
        horizontal
        nestedScrollEnabled
        scrollEnabled={needsScroll}
        showsHorizontalScrollIndicator={needsScroll}
        style={localStyles.tableScroll}
        contentContainerStyle={needsScroll ? undefined : localStyles.tableScrollContentFull}
      >
        <View style={[localStyles.tableInner, tableWidthStyle]}>
          <View style={localStyles.tableHeaderRow}>
            {header.map((cellNodes, colIndex) => (
              <View
                key={`th-${colIndex}`}
                style={[
                  localStyles.tableCellBase,
                  localStyles.tableHeaderCell,
                  { flex: getColumnFlex(colIndex, colCount) },
                  colIndex < colCount - 1 && localStyles.tableCellRightBorder,
                ]}
              >
                <Text selectable style={localStyles.tableHeaderText}>
                  {styleTableNodes(cellNodes, localStyles.tableHeaderText)}
                </Text>
              </View>
            ))}
          </View>

          {rows.map((rowCells, rowIndex) => (
            <View
              key={`tr-${rowIndex}`}
              style={[
                localStyles.tableBodyRow,
                rowIndex % 2 === 1 && localStyles.tableBodyRowAlt,
                rowIndex < rows.length - 1 && localStyles.tableRowBottomBorder,
              ]}
            >
              {Array.from({ length: colCount }).map((_, colIndex) => (
                <View
                  key={`td-${rowIndex}-${colIndex}`}
                  style={[
                    localStyles.tableCellBase,
                    { flex: getColumnFlex(colIndex, colCount) },
                    colIndex < colCount - 1 && localStyles.tableCellRightBorder,
                  ]}
                >
                  <Text selectable style={localStyles.tableCellText}>
                    {styleTableNodes(rowCells[colIndex] ?? [], localStyles.tableCellText)}
                  </Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function MarkdownCodeBlock({
  text,
  language,
}: {
  text: string;
  language?: string;
}) {
  const [copied, setCopied] = useState(false);
  const cleanLanguage = language?.trim().toLowerCase() || 'code';

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleCopy = () => {
    void copyTextToClipboard(text).then((ok) => {
      if (ok) setCopied(true);
    });
  };

  return (
    <View style={localStyles.codeBlockCard}>
      <View style={localStyles.codeLangHeader}>
        <Text style={localStyles.codeLangLabel}>{cleanLanguage}</Text>
        <Pressable
          onPress={handleCopy}
          hitSlop={6}
          style={(state) => [
            localStyles.codeCopyBtn,
            (state as { hovered?: boolean }).hovered && localStyles.codeCopyBtnHovered,
            state.pressed && localStyles.codeCopyBtnPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Copy code block"
        >
          {copied ? (
            <Check size={12} color="#B8F23E" />
          ) : (
            <Copy size={12} color="#C7CCC0" />
          )}
          <Text style={[localStyles.codeCopyText, copied && localStyles.codeCopyTextDone]}>
            {copied ? 'Copied' : 'Copy'}
          </Text>
        </Pressable>
      </View>
      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={true}
        style={localStyles.horizontalScrollThin}
        contentContainerStyle={localStyles.codeScrollContent}
      >
        <View>
          <Text selectable style={[localStyles.codeBlockText, { color: '#F4F6F0' }]}>
            {text}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

class HunterMarkdownRenderer extends Renderer implements RendererInterface {
  constructor() {
    super({ selectable: true });
  }

  paragraph(children: ReactNode[]): ReactNode {
    return (
      <View key={this.getKey()} style={localStyles.paragraphBox}>
        {children}
      </View>
    );
  }

  blockquote(children: ReactNode[]): ReactNode {
    return (
      <View key={this.getKey()} style={localStyles.blockquoteCard}>
        {children}
      </View>
    );
  }

  heading(text: string | ReactNode[], styles?: TextStyle): ReactNode {
    return (
      <Text selectable key={this.getKey()} style={resolveFontStyle('display', '700', styles)}>
        {text}
      </Text>
    );
  }

  strong(children: string | ReactNode[], styles?: TextStyle): ReactNode {
    return (
      <Text key={this.getKey()} style={resolveFontStyle('sans', '700', styles)}>
        {children}
      </Text>
    );
  }

  em(children: string | ReactNode[], styles?: TextStyle): ReactNode {
    return (
      <Text
        key={this.getKey()}
        style={resolveFontStyle('sans', '400', [styles, { fontStyle: 'italic' }])}
      >
        {children}
      </Text>
    );
  }

  del(children: string | ReactNode[], styles?: TextStyle): ReactNode {
    return (
      <Text
        key={this.getKey()}
        style={resolveFontStyle('sans', '400', [styles, { textDecorationLine: 'line-through' }])}
      >
        {children}
      </Text>
    );
  }

  text(text: string | ReactNode[], styles?: TextStyle): ReactNode {
    const isOuterRun = Array.isArray(text);
    return (
      <Text
        selectable={isOuterRun ? true : undefined}
        key={this.getKey()}
        style={resolveFontStyle('sans', '400', styles)}
      >
        {text}
      </Text>
    );
  }

  escape(text: string, styles?: TextStyle): ReactNode {
    return (
      <Text key={this.getKey()} style={resolveFontStyle('sans', '400', styles)}>
        {text}
      </Text>
    );
  }

  codespan(text: string): ReactNode {
    return (
      <Text key={this.getKey()} style={localStyles.codespanText}>
        {text}
      </Text>
    );
  }

  code(
    text: string,
    language?: string,
    _containerStyle?: ViewStyle,
    _textStyle?: TextStyle,
  ): ReactNode {
    return <MarkdownCodeBlock key={this.getKey()} text={text} language={language} />;
  }

  listItem(children: ReactNode[]): ReactNode {
    return (
      <View key={this.getKey()} style={localStyles.listItemInner}>
        {children}
      </View>
    );
  }

  list(
    ordered: boolean,
    li: ReactNode[],
    _listStyle?: ViewStyle,
    _textStyle?: TextStyle,
    startIndex = 1,
  ): ReactNode {
    return (
      <View key={this.getKey()} style={localStyles.listContainer}>
        {li.map((item, index) => (
          <View key={index} style={localStyles.listRow}>
            <Text style={[localStyles.listMarker, ordered && localStyles.listMarkerOrdered]}>
              {ordered ? `${startIndex + index}.` : '\u2022'}
            </Text>
            <View style={localStyles.listItemBody}>{item}</View>
          </View>
        ))}
      </View>
    );
  }

  table(header: ReactNode[][], rows: ReactNode[][][]): ReactNode {
    return <ResponsiveMarkdownTable key={this.getKey()} header={header} rows={rows} />;
  }

  link(
    children: string | ReactNode[],
    href: string,
    styles?: TextStyle,
    title?: string,
  ): ReactNode {
    const safeUrl = sanitizeMarkdownUrl(href);
    if (!safeUrl) {
      return (
        <Text key={this.getKey()} style={resolveFontStyle('sans', '400', styles)}>
          {children}
        </Text>
      );
    }

    return (
      <Text
        key={this.getKey()}
        accessibilityRole="link"
        accessibilityHint="Opens link safely in browser"
        accessibilityLabel={title || 'Open external link'}
        onPress={() => openSafeMarkdownUrl(safeUrl)}
        style={[
          resolveFontStyle('sans', '600', [styles, localStyles.linkText]),
          process.env.EXPO_OS === 'web' ? localStyles.webPointer : null,
        ]}
      >
        {children}
      </Text>
    );
  }

  linkImage(
    href: string,
    imageUrl: string,
    alt?: string,
    style?: ImageStyle,
    title?: string,
  ): ReactNode {
    const safeImage = sanitizeMarkdownUrl(imageUrl);
    if (!safeImage) {
      return (
        <Text selectable key={this.getKey()} style={resolveFontStyle('sans', '400')}>
          {alt || title || ''}
        </Text>
      );
    }

    const imageNode = this.image(safeImage, alt, style, title);
    const safeHref = sanitizeMarkdownUrl(href);
    if (!safeHref) {
      return imageNode;
    }

    return (
      <Pressable
        key={this.getKey()}
        accessibilityRole="link"
        accessibilityHint="Opens link safely in browser"
        onPress={() => openSafeMarkdownUrl(safeHref)}
      >
        {imageNode}
      </Pressable>
    );
  }
}

const MARKDOWN_THEME: NonNullable<useMarkdownHookOptions['theme']> = {
  colors: {
    text: Colors.light.text,
    link: '#2F4F00',
    code: '#161714',
    border: Colors.light.border,
  },
  spacing: {
    xs: 4,
    s: 6,
    m: 10,
    l: 14,
  },
};

const MARKDOWN_STYLES: MarkedStyles = {
  paragraph: {
    paddingVertical: 0,
    marginVertical: 0,
  },
  text: {
    fontSize: 14,
    lineHeight: 21,
    color: Colors.light.text,
  },
  strong: {
    fontSize: 14,
    lineHeight: 21,
    color: Colors.light.text,
  },
  em: {
    fontSize: 14,
    lineHeight: 21,
    color: '#2B2E26',
  },
  strikethrough: {
    fontSize: 14,
    lineHeight: 21,
    color: Colors.light.textSecondary,
  },
  h1: {
    fontWeight: '700',
    fontSize: 17,
    lineHeight: 23,
    color: Colors.light.text,
    marginVertical: 0,
    marginTop: 4,
    paddingBottom: 0,
    borderBottomWidth: 0,
  },
  h2: {
    fontWeight: '700',
    fontSize: 15.5,
    lineHeight: 21,
    color: Colors.light.text,
    marginVertical: 0,
    marginTop: 4,
    paddingBottom: 0,
    borderBottomWidth: 0,
  },
  h3: {
    fontWeight: '700',
    fontSize: 14.5,
    lineHeight: 20,
    color: Colors.light.text,
    marginVertical: 0,
    marginTop: 2,
  },
  h4: {
    fontWeight: '700',
    fontSize: 14,
    lineHeight: 20,
    color: Colors.light.text,
    marginVertical: 0,
    marginTop: 2,
  },
  h5: {
    fontWeight: '700',
    fontSize: 14,
    lineHeight: 20,
    color: Colors.light.text,
    marginVertical: 0,
    marginTop: 2,
  },
  h6: {
    fontWeight: '700',
    fontSize: 14,
    lineHeight: 20,
    color: Colors.light.textSecondary,
    marginVertical: 0,
    marginTop: 2,
  },
  link: {
    fontSize: 14,
    lineHeight: 21,
    fontStyle: 'normal',
    color: '#2F4F00',
    textDecorationLine: 'underline',
  },
  codespan: {
    fontFamily: Fonts.mono,
    fontSize: 12.5,
    lineHeight: 19,
    fontStyle: 'normal',
    backgroundColor: '#EFF3E8',
    color: Colors.light.text,
  },
  codeText: {
    fontFamily: Fonts.mono,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#F2F4EE',
  },
  li: {
    fontSize: 14,
    lineHeight: 21,
    color: Colors.light.text,
  },
  list: {
    marginTop: 0,
  },
  hr: {
    backgroundColor: Colors.light.border,
    borderBottomWidth: 0,
    height: 1,
    marginVertical: 4,
  },
};

/**
 * Isolated Markdown renderer for Hunter AI assistant replies across Web,
 * Expo Go, iOS, and Android with responsive tables, unified typography, and safe URIs.
 */
export const HunterMarkdownText = React.memo(function HunterMarkdownText({
  content,
  isStreaming = false,
}: HunterMarkdownTextProps) {
  const preparedContent = useMemo(
    () => normalizeStreamingMarkdown(content, isStreaming),
    [content, isStreaming],
  );
  // Fresh renderer per content/streaming update keeps Slugger keys deterministic from 0.
  const renderer = new HunterMarkdownRenderer();

  const elements = useMarkdown(preparedContent, {
    renderer,
    styles: MARKDOWN_STYLES,
    theme: MARKDOWN_THEME,
    colorScheme: 'light',
  });

  return (
    <View style={localStyles.root}>
      {elements.map((element, index) =>
        element !== null && element !== undefined ? (
          <Fragment key={`md-${index}`}>{element}</Fragment>
        ) : null,
      )}
    </View>
  );
});

const localStyles = StyleSheet.create({
  root: {
    width: '100%',
    minWidth: 0,
    gap: 8,
  },
  paragraphBox: {
    paddingVertical: 0,
    marginVertical: 0,
  },
  blockquoteCard: {
    borderLeftWidth: 3,
    borderLeftColor: Colors.light.primary,
    backgroundColor: '#F8FAF4',
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 4,
  },
  listContainer: {
    width: '100%',
    minWidth: 0,
    gap: 5,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    minWidth: 0,
  },
  listMarker: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13.5,
    lineHeight: 21,
    color: Colors.light.textSecondary,
    minWidth: 10,
  },
  listMarkerOrdered: {
    minWidth: 20,
  },
  listItemBody: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  listItemInner: {
    minWidth: 0,
    gap: 4,
  },
  tableOuter: {
    width: '100%',
    minWidth: 0,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  tableScroll: {
    width: '100%',
    ...(process.env.EXPO_OS === 'web'
      ? ({
          scrollbarWidth: 'thin',
          scrollbarColor: '#D5DACD transparent',
        } as any)
      : null),
  },
  tableScrollContentFull: {
    flexGrow: 1,
    width: '100%',
  },
  tableInner: {
    width: '100%',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: '#F4F6F0',
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
  },
  tableBodyRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: '#FFFFFF',
  },
  tableBodyRowAlt: {
    backgroundColor: '#FAFBF7',
  },
  tableRowBottomBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#EEF1E9',
  },
  tableCellBase: {
    flexBasis: 0,
    minWidth: 0,
    paddingHorizontal: 10,
    paddingVertical: 8,
    justifyContent: 'flex-start',
  },
  tableCellRightBorder: {
    borderRightWidth: 1,
    borderRightColor: '#EEF1E9',
  },
  tableHeaderCell: {
    paddingVertical: 9,
  },
  tableHeaderText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12.5,
    lineHeight: 18,
    color: Colors.light.text,
  },
  tableCellText: {
    fontSize: 13,
    lineHeight: 19,
  },
  horizontalScrollThin: {
    ...(process.env.EXPO_OS === 'web'
      ? ({
          scrollbarWidth: 'thin',
          scrollbarColor: '#3A3E34 transparent',
        } as any)
      : null),
  },
  codespanText: {
    fontFamily: Fonts.mono,
    fontSize: 12.5,
    lineHeight: 19,
    fontStyle: 'normal',
    backgroundColor: '#EFF3E8',
    color: Colors.light.text,
  },
  codeBlockCard: {
    width: '100%',
    minWidth: 0,
    backgroundColor: '#161714',
    borderRadius: Radius.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  codeLangHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#262922',
  },
  codeLangLabel: {
    fontFamily: Fonts.mono,
    fontSize: 10.5,
    color: '#A0A49B',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  codeCopyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.xs,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  codeCopyBtnHovered: {
    backgroundColor: '#262922',
  },
  codeCopyBtnPressed: {
    opacity: 0.78,
  },
  codeCopyText: {
    fontFamily: Fonts.mono,
    fontSize: 11,
    color: '#C7CCC0',
  },
  codeCopyTextDone: {
    color: '#B8F23E',
  },
  codeScrollContent: {
    padding: 10,
  },
  codeBlockText: {
    fontFamily: Fonts.mono,
    fontSize: 12.5,
    lineHeight: 18.5,
    color: '#F4F6F0',
  },
  linkText: {
    fontStyle: 'normal',
    color: '#2F4F00',
    textDecorationLine: 'underline',
  },
  webPointer: {
    ...(process.env.EXPO_OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
});
