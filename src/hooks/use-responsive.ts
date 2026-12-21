import { useWindowDimensions } from 'react-native';
import {
  resolveResponsiveMetrics,
  type ResponsiveMetrics,
  type ResponsiveTier,
} from './responsive.utils';

export { resolveResponsiveMetrics, type ResponsiveMetrics, type ResponsiveTier };

/** Reactive viewport metrics synchronized with window dimensions. */
export function useResponsive(): ResponsiveMetrics {
  const { width, height } = useWindowDimensions();
  return resolveResponsiveMetrics(width, height);
}
