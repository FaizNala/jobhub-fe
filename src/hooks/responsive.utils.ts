import { Breakpoints, Layout } from '@/constants/layout-tokens';

export type ResponsiveTier = 'mobile' | 'tablet' | 'desktop' | 'wide';

export interface ResponsiveMetrics {
  width: number;
  height: number;
  tier: ResponsiveTier;
  isMobile: boolean;
  isTablet: boolean;
  isTabletUp: boolean;
  isDesktop: boolean;
  isWide: boolean;
  showSidebar: boolean;
  gutter: number;
  contentWidth: number;
}

/** Resolves canonical responsive tier and workspace metrics from viewport dimensions. */
export function resolveResponsiveMetrics(
  width: number,
  height: number
): ResponsiveMetrics {
  const safeWidth = Number.isFinite(width) && width > 0 ? width : 0;
  const safeHeight = Number.isFinite(height) && height > 0 ? height : 0;

  const isTabletUp = safeWidth >= Breakpoints.tablet;
  const isDesktop = safeWidth >= Breakpoints.desktop;
  const isWide = safeWidth >= Breakpoints.wide;
  const isMobile = !isTabletUp;
  const isTablet = isTabletUp && !isDesktop;
  const showSidebar = isDesktop;

  const tier: ResponsiveTier = isWide
    ? 'wide'
    : isDesktop
      ? 'desktop'
      : isTablet
        ? 'tablet'
        : 'mobile';

  const gutter = isDesktop
    ? Layout.gutterDesktop
    : isTablet
      ? Layout.gutterTablet
      : Layout.gutterMobile;

  const contentWidth = showSidebar
    ? Math.max(0, safeWidth - Layout.sidebarWidth)
    : safeWidth;

  return {
    width: safeWidth,
    height: safeHeight,
    tier,
    isMobile,
    isTablet,
    isTabletUp,
    isDesktop,
    isWide,
    showSidebar,
    gutter,
    contentWidth,
  };
}
