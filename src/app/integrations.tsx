import React, { useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  Platform,
  useWindowDimensions,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { Colors, Radius, SurfacePresets, Layout, ControlPresets } from '@/constants/theme';
import { useDockClearance } from '@/components/organisms/floating-dock';
import { Display, Label, Heading, Body, Text } from '@/components/atoms/typography';
import { IntegrationCard } from '@/components/molecules/IntegrationCard';
import { IntegrationSheet } from '@/components/molecules/IntegrationSheet';
import { IntegrationSkeleton } from '@/components/molecules/IntegrationSkeleton';
import { useIntegrationsContext } from '@/contexts/IntegrationsContext';

type TabType = 'all' | 'connected' | 'available' | 'soon';

const TABS: { id: TabType; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'connected', label: 'Connected' },
  { id: 'available', label: 'Available' },
  { id: 'soon', label: 'Coming soon' },
];

export default function IntegrationsScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 640;
  const isTablet = width >= 640 && width < 1024;
  const isDesktop = width >= 1024;
  const dockClearance = useDockClearance();
  const { tab: tabParam } = useLocalSearchParams<{ tab?: string }>();
  const [activeTab, setActiveTab] = useState<TabType>(
    (tabParam as TabType) || 'all'
  );

  const {
    integrations,
    isLoading,
    error,
    connect,
    disconnect,
    sync,
  } = useIntegrationsContext();

  const [selectedIntegration, setSelectedIntegration] = useState<any>(null);
  const [isSheetVisible, setIsSheetVisible] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [isSyncing, setIsSyncing] = useState<string | null>(null);

  // Get toggleFeature from context
  const { toggleFeature } = useIntegrationsContext();

  // Calculate number of columns based on screen width
  const numColumns = isMobile ? 1 : 2;

  // Group integrations by status
  const grouped = useMemo(() => {
    const connected = integrations.filter(i => i.status === 'connected');
    const needsAttention = integrations.filter(i => i.status === 'error');
    const available = integrations.filter(i => i.status === 'disconnected');
    const soon = integrations.filter(i => i.status === 'coming_soon');

    return { connected, needsAttention, available, soon };
  }, [integrations]);

  // Filter by active tab
  const filteredIntegrations = useMemo(() => {
    switch (activeTab) {
      case 'connected':
        return grouped.connected;
      case 'available':
        return grouped.available;
      case 'soon':
        return grouped.soon;
      default:
        return integrations; // 'all'
    }
  }, [activeTab, integrations, grouped]);

  const handleConnect = async (integrationId: string) => {
    setIsConnecting(true);
    try {
      await connect(integrationId);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async (integrationId: string) => {
    setIsDisconnecting(true);
    try {
      await disconnect(integrationId);
      setIsSheetVisible(false);
    } finally {
      setIsDisconnecting(false);
    }
  };

  const handleSync = async (integrationId: string) => {
    setIsSyncing(integrationId);
    try {
      await sync(integrationId);
    } finally {
      setIsSyncing(null);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/profile');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={handleBack}
          style={state => [
            styles.backButton,
            state.pressed && styles.backButtonPressed,
            Platform.OS === 'web' && (state as { focused?: boolean }).focused
              ? styles.webFocusRing
              : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Go back">
          <ChevronLeft size={20} color="#121212" strokeWidth={2.2} />
        </Pressable>
        <Display style={styles.title}>Manage integrations</Display>
        <View style={{ width: 44 }} />
      </View>

      {/* Tabs - Inside centered container */}
      <View
        style={[
          styles.centeredLayout,
          isTablet && styles.centeredLayoutTablet,
          isDesktop && styles.centeredLayoutDesktop,
        ]}>
        <View style={styles.tabsWrapper}>
          <ScrollView
            ref={
              Platform.OS !== 'web'
                ? (ref: any) => {
                    // Auto-scroll active tab into view on mobile
                    if (ref && activeTab) {
                      const tabIndex = TABS.findIndex(t => t.id === activeTab);
                      if (tabIndex >= 0) {
                        setTimeout(() => {
                          const offset = tabIndex * 120;
                          ref.scrollTo({ x: offset, animated: true });
                        }, 100);
                      }
                    }
                  }
                : undefined
            }
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsContainer}
            scrollEventThrottle={16}
            style={[
              styles.tabsScroll,
              Platform.OS === 'web' ? (styles.tabsScrollWebHidden as any) : {},
            ]}>
            {TABS.map(tab => {
              const count = tab.id === 'all'
                ? integrations.length
                : tab.id === 'connected'
                  ? grouped.connected.length
                  : tab.id === 'available'
                    ? grouped.available.length
                    : grouped.soon.length;

              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setActiveTab(tab.id)}
                  style={state => [
                    styles.tab,
                    activeTab === tab.id && styles.tabActive,
                    state.pressed && styles.tabPressed,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                  ]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: activeTab === tab.id }}
                  accessibilityLabel={`${tab.label}, ${count} items`}>
                  <Text
                    style={[
                      styles.tabLabel,
                      activeTab === tab.id && styles.tabLabelActive,
                    ]}>
                    {tab.label}
                  </Text>
                  <View
                    style={[
                      styles.tabBadge,
                      activeTab === tab.id && styles.tabBadgeActive,
                    ]}>
                    <Text
                      style={[
                        styles.tabBadgeText,
                        activeTab === tab.id && styles.tabBadgeTextActive,
                      ]}>
                      {count}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {/* Content */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: dockClearance }}>
        <View
          style={[
            styles.centeredLayout,
            isTablet && styles.centeredLayoutTablet,
            isDesktop && styles.centeredLayoutDesktop,
          ]}>
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#121212" />
              <Body style={styles.loadingText}>Loading integrations...</Body>
            </View>
          ) : error ? (
            <View style={styles.errorContainer}>
              <Body style={styles.errorText}>{error}</Body>
            </View>
          ) : filteredIntegrations.length > 0 ? (
            <>
              {/* Show grouped sections when viewing "All" */}
              {activeTab === 'all' ? (
                <>
                  {grouped.connected.length > 0 ? (
                    <View style={styles.section}>
                      <Heading style={styles.sectionTitle}>
                        {`Connected · ${grouped.connected.length}`}
                      </Heading>
                      <View style={[
                        styles.grid,
                        (isTablet || isDesktop) && styles.gridTablet,
                      ]}>
                        {grouped.connected.map(integration => (
                          <View
                            key={integration.id}
                            style={[
                              styles.cardWrapper,
                              numColumns === 1 && styles.cardWrapperFullWidth,
                            ]}>
                            <IntegrationCard
                              integration={integration}
                              onPress={() => {
                                setSelectedIntegration(integration);
                                setIsSheetVisible(true);
                              }}
                              onSync={handleSync}
                              onDisconnect={handleDisconnect}
                              isLoading={
                                isConnecting ||
                                (isSyncing === integration.id) ||
                                isDisconnecting
                              }
                            />
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}

                  {grouped.needsAttention.length > 0 ? (
                    <View style={styles.section}>
                      <Heading style={styles.sectionTitle}>
                        {`Needs attention · ${grouped.needsAttention.length}`}
                      </Heading>
                      <View style={[
                        styles.grid,
                        (isTablet || isDesktop) && styles.gridTablet,
                      ]}>
                        {grouped.needsAttention.map(integration => (
                          <View
                            key={integration.id}
                            style={[
                              styles.cardWrapper,
                              numColumns === 1 && styles.cardWrapperFullWidth,
                            ]}>
                            <IntegrationCard
                              integration={integration}
                              onPress={() => {
                                setSelectedIntegration(integration);
                                setIsSheetVisible(true);
                              }}
                              onConnect={() => handleConnect(integration.id)}
                              isLoading={isConnecting}
                            />
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}

                  {grouped.available.length > 0 ? (
                    <View style={styles.section}>
                      <Heading style={styles.sectionTitle}>
                        {`Available · ${grouped.available.length}`}
                      </Heading>
                      <View style={[
                        styles.grid,
                        (isTablet || isDesktop) && styles.gridTablet,
                      ]}>
                        {grouped.available.map(integration => (
                          <View
                            key={integration.id}
                            style={[
                              styles.cardWrapper,
                              numColumns === 1 && styles.cardWrapperFullWidth,
                            ]}>
                            <IntegrationCard
                              integration={integration}
                              onPress={() => {
                                setSelectedIntegration(integration);
                                setIsSheetVisible(true);
                              }}
                              onConnect={() => handleConnect(integration.id)}
                              isLoading={isConnecting}
                            />
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}

                  {grouped.soon.length > 0 ? (
                    <View style={styles.section}>
                      <Heading style={styles.sectionTitle}>
                        {`Coming soon · ${grouped.soon.length}`}
                      </Heading>
                      <View style={[
                        styles.grid,
                        (isTablet || isDesktop) && styles.gridTablet,
                      ]}>
                        {grouped.soon.map(integration => (
                          <View
                            key={integration.id}
                            style={[
                              styles.cardWrapper,
                              numColumns === 1 && styles.cardWrapperFullWidth,
                            ]}>
                            <IntegrationCard
                              integration={integration}
                              onPress={() => {
                                setSelectedIntegration(integration);
                                setIsSheetVisible(true);
                              }}
                            />
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}
                </>
              ) : null}

              {/* Show flat list for other tabs */}
              {activeTab !== 'all' ? (
                <View style={[
                  styles.grid,
                  (isTablet || isDesktop) && styles.gridTablet,
                ]}>
                  {filteredIntegrations.map(integration => (
                    <View
                      key={integration.id}
                      style={[
                        styles.cardWrapper,
                        numColumns === 1 && styles.cardWrapperFullWidth,
                      ]}>
                      <IntegrationCard
                        integration={integration}
                        onPress={() => {
                          setSelectedIntegration(integration);
                          setIsSheetVisible(true);
                        }}
                        onConnect={
                          integration.status === 'disconnected' ||
                          integration.status === 'error'
                            ? () => handleConnect(integration.id)
                            : undefined
                        }
                        onSync={integration.status === 'connected' ? handleSync : undefined}
                        onDisconnect={integration.status === 'connected' ? handleDisconnect : undefined}
                        isLoading={
                          isConnecting ||
                          (isSyncing === integration.id) ||
                          isDisconnecting
                        }
                      />
                    </View>
                  ))}
                </View>
              ) : null}
            </>
          ) : (
            <View style={styles.emptyContainer}>
              <Body style={styles.emptyText}>No integrations in this category</Body>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Integration Sheet */}
      {selectedIntegration ? (
        <IntegrationSheet
          integration={selectedIntegration}
          visible={isSheetVisible}
          onClose={() => setIsSheetVisible(false)}
          onConnect={async () => {
            await handleConnect(selectedIntegration.id);
          }}
          onDisconnect={async () => {
            await handleDisconnect(selectedIntegration.id);
          }}
          onToggleFeature={toggleFeature}
          isConnecting={isConnecting}
          isDisconnecting={isDisconnecting}
          isSyncing={isSyncing}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
    minHeight: 56,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  backButtonPressed: {
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: '#121212',
    textAlign: 'center',
    flex: 1,
  },
  tabsWrapper: {
    height: 64,
    flexGrow: 0,
    flexShrink: 0,
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
    backgroundColor: Colors.light.background,
  },
  tabsScroll: {
    height: 64,
    flexGrow: 0,
    flexShrink: 0,
  },
  tabsContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    flexGrow: 0,
    flexShrink: 0,
    alignItems: 'center',
  },
  tabsScrollWebHidden: {
    scrollbarWidth: 'none',
    msOverflowStyle: 'none',
    WebkitScrollbar: 'none',
    WebkitScrollingTouch: 'touch',
  } as any,
  tab: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexShrink: 0,
    ...ControlPresets.tabDefault,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer', whiteSpace: 'nowrap' } as any) : null),
  },
  tabActive: {
    ...ControlPresets.selectableActiveLime,
  },
  tabPressed: {
    opacity: 0.85,
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: Colors.light.text,
  },
  tabLabelActive: {
    color: '#121212',
  },
  tabBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF3E8',
  },
  tabBadgeActive: {
    backgroundColor: '#121212',
  },
  tabBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#5A5D54',
    fontVariant: ['tabular-nums'],
  },
  tabBadgeTextActive: {
    color: Colors.light.primary,
  },
  centeredLayout: {
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
    paddingHorizontal: 16,
  },
  centeredLayoutTablet: {
    paddingHorizontal: 24,
  },
  centeredLayoutDesktop: {
    paddingHorizontal: 32,
  },
  contentWrapper: {
    paddingVertical: 16,
    paddingBottom: 24,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: '#5A5D54',
  },
  errorContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  errorText: {
    fontSize: 13,
    color: '#991B1B',
    textAlign: 'center',
  },
  section: {
    marginBottom: 28,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: 0.2,
    marginTop: 24,
    marginBottom: 12,
  },
  grid: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    ...(Platform.OS === 'web'
      ? ({
          display: 'grid',
          gridTemplateColumns: '1fr',
          gap: 12,
        } as any)
      : {}),
  },
  gridTablet: {
    ...(Platform.OS === 'web'
      ? ({
          gridTemplateColumns: 'repeat(2, 1fr)',
        } as any)
      : {}),
  },
  gridDesktop: {
    ...(Platform.OS === 'web'
      ? ({
          gridTemplateColumns: 'repeat(2, 1fr)',
        } as any)
      : {}),
  },
  cardWrapper: {
    flexBasis: '100%',
    minWidth: 0,
    ...(Platform.OS === 'web'
      ? { flexBasis: 'auto' }
      : {}),
  },
  cardWrapperFullWidth: {
    flexBasis: '100%',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  emptyText: {
    fontSize: 13,
    color: '#5A5D54',
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
});
