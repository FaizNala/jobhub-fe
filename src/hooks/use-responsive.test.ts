import { describe, expect, it } from 'bun:test';
import { Layout } from '@/constants/layout-tokens';
import { resolveResponsiveMetrics } from './responsive.utils';

describe('resolveResponsiveMetrics', () => {
  it('resolves mobile geometry below tablet breakpoint', () => {
    const metrics = resolveResponsiveMetrics(390, 844);
    expect(metrics.tier).toBe('mobile');
    expect(metrics.isMobile).toBe(true);
    expect(metrics.isTablet).toBe(false);
    expect(metrics.isDesktop).toBe(false);
    expect(metrics.showSidebar).toBe(false);
    expect(metrics.gutter).toBe(Layout.gutterMobile);
    expect(metrics.contentWidth).toBe(390);
  });

  it('resolves tablet geometry between 640 and 1023 widths', () => {
    for (const width of [640, 768]) {
      const metrics = resolveResponsiveMetrics(width, 1024);
      expect(metrics.tier).toBe('tablet');
      expect(metrics.isMobile).toBe(false);
      expect(metrics.isTablet).toBe(true);
      expect(metrics.isTabletUp).toBe(true);
      expect(metrics.isDesktop).toBe(false);
      expect(metrics.showSidebar).toBe(false);
      expect(metrics.gutter).toBe(Layout.gutterTablet);
      expect(metrics.contentWidth).toBe(width);
    }
  });

  it('resolves desktop geometry and subtracts sidebar width at 1024+', () => {
    for (const width of [1024, 1280]) {
      const metrics = resolveResponsiveMetrics(width, 800);
      expect(metrics.tier).toBe('desktop');
      expect(metrics.isDesktop).toBe(true);
      expect(metrics.isWide).toBe(false);
      expect(metrics.showSidebar).toBe(true);
      expect(metrics.gutter).toBe(Layout.gutterDesktop);
      expect(metrics.contentWidth).toBe(width - Layout.sidebarWidth);
    }
  });

  it('resolves wide tier at 1440px while subtracting sidebar width', () => {
    const metrics = resolveResponsiveMetrics(1440, 900);
    expect(metrics.tier).toBe('wide');
    expect(metrics.isDesktop).toBe(true);
    expect(metrics.isWide).toBe(true);
    expect(metrics.showSidebar).toBe(true);
    expect(metrics.gutter).toBe(Layout.gutterDesktop);
    expect(metrics.contentWidth).toBe(1440 - Layout.sidebarWidth);
  });
});
