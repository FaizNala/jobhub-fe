import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Link, usePathname } from 'expo-router';
import {
  Bot,
  Briefcase,
  Coins,
  Compass,
  FileText,
  Home,
  User,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { BrandWordmark } from '@/components/atoms/brand-wordmark';
import { Body, Label, Text } from '@/components/atoms/typography';
import { Colors, Layout, Radius } from '@/constants/theme';
import { useAuth } from '@/modules/auth';

type SidebarIconComponent = React.ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>;

interface SidebarNavItem {
  id: string;
  route: string;
  label: string;
  icon: SidebarIconComponent;
  isAccentHero?: boolean;
}

const WORKSPACE_ITEMS: SidebarNavItem[] = [
  { id: 'home', route: '/', label: 'Home', icon: Home },
  { id: 'explore', route: '/explore', label: 'Explore Jobs', icon: Compass },
  { id: 'tracker', route: '/jobs', label: 'Tracker', icon: Briefcase },
  { id: 'hunter', route: '/agent', label: 'Hunter AI', icon: Bot, isAccentHero: true },
  { id: 'cv', route: '/cv', label: 'CV Studio', icon: FileText },
];

const ACCOUNT_ITEMS: SidebarNavItem[] = [
  { id: 'profile', route: '/profile', label: 'Profile', icon: User },
  { id: 'billing', route: '/billing', label: 'Billing', icon: Coins },
];

function isRouteActive(pathname: string, route: string): boolean {
  if (route === '/') {
    return pathname === '/' || pathname === '' || pathname === '/index';
  }
  return pathname === route || pathname.startsWith(`${route}/`);
}

function triggerLightNavHaptic() {
  if (process.env.EXPO_OS === 'ios') {
    Haptics.selectionAsync().catch(() => {});
  }
}

interface SidebarNavRowProps {
  item: SidebarNavItem;
  active: boolean;
  availableCredits: number | null;
}

function SidebarNavRow({ item, active, availableCredits }: SidebarNavRowProps) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);

  const IconComponent = item.icon;
  const showCreditBadge = item.id === 'billing' && availableCredits !== null;

  return (
    <Link href={item.route as any} replace asChild>
      <Pressable
        onPress={triggerLightNavHaptic}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        onFocus={event => {
          if (process.env.EXPO_OS === 'web') {
            const target = event.target as unknown as { matches?: (selector: string) => boolean };
            setFocused(Boolean(target?.matches?.(':focus-visible')));
          }
        }}
        onBlur={() => setFocused(false)}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={item.label}
        style={StyleSheet.flatten([
          styles.navItem,
          active ? styles.navItemActive : hovered && styles.navItemHovered,
          pressed && styles.pressedSoft,
          process.env.EXPO_OS === 'web' ? styles.webNoDefaultOutline : null,
          process.env.EXPO_OS === 'web' && focused ? styles.webFocusRing : null,
        ])}>
        <IconComponent
          size={18}
          color={
            active
              ? item.isAccentHero
                ? Colors.light.primary
                : Colors.light.card
              : Colors.light.text
          }
          strokeWidth={active ? 2.4 : 2}
        />
        <Text
          numberOfLines={1}
          style={[styles.navLabel, active ? styles.navLabelActive : styles.navLabelIdle]}>
          {item.label}
        </Text>
        {showCreditBadge ? (
          <View style={[styles.creditPill, active && styles.creditPillActive]}>
            <Label style={[styles.creditPillText, active && styles.creditPillTextActive]}>
              {availableCredits.toLocaleString()}
            </Label>
          </View>
        ) : null}
      </Pressable>
    </Link>
  );
}

interface SidebarAccountCardProps {
  candidateName: string;
  avatarInitial: string;
  planName: string;
  availableCredits: number;
}

function SidebarAccountCard({
  candidateName,
  avatarInitial,
  planName,
  availableCredits,
}: SidebarAccountCardProps) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);

  return (
    <Link href={'/profile' as any} replace asChild>
      <Pressable
        onPress={triggerLightNavHaptic}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        onFocus={event => {
          if (process.env.EXPO_OS === 'web') {
            const target = event.target as unknown as { matches?: (selector: string) => boolean };
            setFocused(Boolean(target?.matches?.(':focus-visible')));
          }
        }}
        onBlur={() => setFocused(false)}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        accessibilityRole="button"
        accessibilityLabel="Open Profile and Plan summary"
        style={StyleSheet.flatten([
          styles.accountCard,
          hovered && styles.accountCardHovered,
          pressed && styles.pressedSoft,
          process.env.EXPO_OS === 'web' ? styles.webNoDefaultOutline : null,
          process.env.EXPO_OS === 'web' && focused ? styles.webFocusRing : null,
        ])}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{avatarInitial}</Text>
        </View>
        <View style={styles.accountMeta}>
          <Body style={styles.accountName} numberOfLines={1}>
            {candidateName}
          </Body>
          <Label style={styles.accountSub} numberOfLines={1}>
            {`${planName} · ${availableCredits.toLocaleString()} credits`}
          </Label>
        </View>
      </Pressable>
    </Link>
  );
}

/** Persistent desktop navigation rail shown at >= 1024px viewports. */
export function DesktopSidebar() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { user, subscription, wallet } = useAuth();

  const candidateName = user?.name?.trim() || 'Candidate';
  const avatarInitial = candidateName.charAt(0).toUpperCase() || 'C';
  const planName = subscription?.planName?.trim().toUpperCase() || 'FREE';
  const availableCredits = wallet?.availableCredits ?? 0;

  return (
    <View
      style={[
        styles.rail,
        {
          paddingTop: Math.max(insets.top + 12, 16),
          paddingBottom: Math.max(insets.bottom + 10, 12),
        },
      ]}
      accessibilityRole="tablist">
      <View style={styles.brandBlock}>
        <BrandWordmark size={22} />
        <Label style={styles.workspaceTag}>CAREER WORKSPACE</Label>
      </View>

      <ScrollView
        style={styles.navScroll}
        contentContainerStyle={styles.navContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.navGroup}>
          <Label style={styles.groupTitle}>WORKSPACE</Label>
          {WORKSPACE_ITEMS.map((item) => (
            <SidebarNavRow
              key={item.id}
              item={item}
              active={isRouteActive(pathname, item.route)}
              availableCredits={wallet ? availableCredits : null}
            />
          ))}
        </View>

        <View style={styles.navGroup}>
          <Label style={styles.groupTitle}>ACCOUNT</Label>
          {ACCOUNT_ITEMS.map((item) => (
            <SidebarNavRow
              key={item.id}
              item={item}
              active={isRouteActive(pathname, item.route)}
              availableCredits={wallet ? availableCredits : null}
            />
          ))}
        </View>
      </ScrollView>

      <View style={styles.accountFooter}>
        <SidebarAccountCard
          candidateName={candidateName}
          avatarInitial={avatarInitial}
          planName={planName}
          availableCredits={availableCredits}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    width: Layout.sidebarWidth,
    flexShrink: 0,
    backgroundColor: Colors.light.card,
    borderRightWidth: 1,
    borderRightColor: Colors.light.border,
    justifyContent: 'space-between',
    gap: 10,
  },
  brandBlock: {
    paddingHorizontal: 20,
    gap: 2,
  },
  workspaceTag: {
    fontSize: 10,
    letterSpacing: 1.1,
    fontWeight: '700',
    color: Colors.light.textMuted,
  },
  navScroll: {
    flex: 1,
    minHeight: 0,
    ...(process.env.EXPO_OS === 'web'
      ? ({ scrollbarWidth: 'thin', scrollbarColor: '#D5DACD transparent' } as any)
      : null),
  },
  navContent: {
    gap: 14,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  accountFooter: {
    paddingHorizontal: 12,
  },
  navGroup: {
    gap: 2,
  },
  groupTitle: {
    paddingHorizontal: 12,
    paddingBottom: 2,
    fontSize: 10,
    letterSpacing: 1,
    fontWeight: '700',
    color: Colors.light.textMuted,
  },
  navItem: {
    minHeight: 38,
    borderRadius: Radius.full,
    borderCurve: 'continuous',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    ...(process.env.EXPO_OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  navItemHovered: {
    backgroundColor: Colors.light.background,
  },
  navItemActive: {
    backgroundColor: Colors.light.darkAnchor,
  },
  navLabel: {
    flex: 1,
    fontSize: 14,
    lineHeight: 18,
  },
  navLabelIdle: {
    color: Colors.light.text,
    fontWeight: '600',
  },
  navLabelActive: {
    color: Colors.light.card,
    fontWeight: '700',
  },
  creditPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
    backgroundColor: Colors.light.tagBackground,
  },
  creditPillActive: {
    backgroundColor: Colors.dark.tagBackground,
  },
  creditPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.light.text,
  },
  creditPillTextActive: {
    color: Colors.light.primary,
  },
  accountCard: {
    minHeight: 50,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.light.border,
    backgroundColor: Colors.light.background,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...(process.env.EXPO_OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  accountCardHovered: {
    borderColor: Colors.light.borderStrong,
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    backgroundColor: Colors.light.darkAnchor,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.light.primary,
  },
  accountMeta: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  accountName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.light.text,
  },
  accountSub: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.light.textSecondary,
  },
  pressedSoft: {
    opacity: 0.78,
  },
  webNoDefaultOutline: {
    outlineStyle: 'none',
  } as any,
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: Colors.light.darkAnchor,
    outlineOffset: 1,
  } as any,
});
