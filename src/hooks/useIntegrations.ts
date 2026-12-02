import { useState, useCallback, useEffect } from 'react';
import { Integration, IntegrationId, IntegrationsState } from '@/modules/integrations/types';
import { MOCK_INTEGRATIONS } from '@/modules/integrations/mockData';

export function useIntegrations() {
  const [state, setState] = useState<IntegrationsState>({
    integrations: [],
    isLoading: true,
    error: null,
    selectedIntegration: null,
    isSheetVisible: false,
    isConnecting: false,
    isDisconnecting: false,
    isSyncing: null,
  });

  // Simulate initial load with skeleton
  useEffect(() => {
    const timer = setTimeout(() => {
      setState(prev => ({
        ...prev,
        integrations: [...MOCK_INTEGRATIONS],
        isLoading: false,
      }));
    }, 800);

    return () => clearTimeout(timer);
  }, []);

  const connect = useCallback(
    async (integrationId: IntegrationId): Promise<void> => {
      return new Promise(resolve => {
        setState(prev => ({ ...prev, isConnecting: true }));

        // TODO: replace with real API
        // POST /api/integrations/{integrationId}/connect
        const timer = setTimeout(() => {
          setState(prev => ({
            ...prev,
            integrations: prev.integrations.map(i =>
              i.id === integrationId
                ? {
                    ...i,
                    status: 'connected' as const,
                    lastSynced: Date.now(),
                  }
                : i
            ),
            isConnecting: false,
          }));
          resolve();
        }, 1200);

        return () => clearTimeout(timer);
      });
    },
    []
  );

  const disconnect = useCallback(
    async (integrationId: IntegrationId): Promise<void> => {
      return new Promise(resolve => {
        setState(prev => ({ ...prev, isDisconnecting: true }));

        // TODO: replace with real API
        // POST /api/integrations/{integrationId}/disconnect
        const timer = setTimeout(() => {
          setState(prev => ({
            ...prev,
            integrations: prev.integrations.map(i =>
              i.id === integrationId
                ? {
                    ...i,
                    status: 'disconnected' as const,
                    lastSynced: undefined,
                    features: i.features.map(f => ({ ...f, enabled: false })),
                  }
                : i
            ),
            isDisconnecting: false,
          }));
          resolve();
        }, 800);

        return () => clearTimeout(timer);
      });
    },
    []
  );

  const sync = useCallback(
    async (integrationId: IntegrationId): Promise<void> => {
      return new Promise(resolve => {
        setState(prev => ({ ...prev, isSyncing: integrationId }));

        // TODO: replace with real API
        // POST /api/integrations/{integrationId}/sync
        const timer = setTimeout(() => {
          setState(prev => ({
            ...prev,
            integrations: prev.integrations.map(i =>
              i.id === integrationId ? { ...i, lastSynced: Date.now() } : i
            ),
            isSyncing: null,
          }));
          resolve();
        }, 1000);

        return () => clearTimeout(timer);
      });
    },
    []
  );

  const toggleFeature = useCallback(
    async (integrationId: IntegrationId, featureId: string, enabled: boolean): Promise<void> => {
      return new Promise(resolve => {
        // TODO: replace with real API
        // PATCH /api/integrations/{integrationId}/features/{featureId}
        setState(prev => ({
          ...prev,
          integrations: prev.integrations.map(i =>
            i.id === integrationId
              ? {
                  ...i,
                  features: i.features.map(f =>
                    f.id === featureId ? { ...f, enabled } : f
                  ),
                }
              : i
          ),
        }));
        resolve();
      });
    },
    []
  );

  const selectIntegration = useCallback((integration: Integration | null) => {
    setState(prev => ({
      ...prev,
      selectedIntegration: integration,
      isSheetVisible: integration !== null,
    }));
  }, []);

  const closeSheet = useCallback(() => {
    setState(prev => ({
      ...prev,
      selectedIntegration: null,
      isSheetVisible: false,
    }));
  }, []);

  return {
    ...state,
    connect,
    disconnect,
    sync,
    toggleFeature,
    selectIntegration,
    closeSheet,
  };
}
