import React, { createContext, useContext, useState, useEffect } from 'react';
import { Integration } from '@/modules/integrations/types';
import { MOCK_INTEGRATIONS } from '@/modules/integrations/mockData';

interface IntegrationsContextType {
  integrations: Integration[];
  isLoading: boolean;
  error: string | null;
  connect: (integrationId: string) => Promise<void>;
  disconnect: (integrationId: string) => Promise<void>;
  sync: (integrationId: string) => Promise<void>;
  toggleFeature: (integrationId: string, featureId: string, enabled: boolean) => Promise<void>;
}

const IntegrationsContext = createContext<IntegrationsContextType | undefined>(undefined);

export function IntegrationsProvider({ children }: { children: React.ReactNode }) {
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Simulate initial load
  useEffect(() => {
    const timer = setTimeout(() => {
      setIntegrations([...MOCK_INTEGRATIONS]);
      setIsLoading(false);
    }, 800);

    return () => clearTimeout(timer);
  }, []);

  const connect = async (integrationId: string): Promise<void> => {
    return new Promise(resolve => {
      // TODO: replace with real API
      const timer = setTimeout(() => {
        setIntegrations(prev =>
          prev.map(i =>
            i.id === integrationId
              ? {
                  ...i,
                  status: 'connected' as const,
                  lastSynced: Date.now(),
                }
              : i
          )
        );
        resolve();
      }, 1200);

      return () => clearTimeout(timer);
    });
  };

  const disconnect = async (integrationId: string): Promise<void> => {
    return new Promise(resolve => {
      // TODO: replace with real API
      const timer = setTimeout(() => {
        setIntegrations(prev =>
          prev.map(i =>
            i.id === integrationId
              ? {
                  ...i,
                  status: 'disconnected' as const,
                  lastSynced: undefined,
                  features: i.features.map(f => ({ ...f, enabled: false })),
                }
              : i
          )
        );
        resolve();
      }, 800);

      return () => clearTimeout(timer);
    });
  };

  const sync = async (integrationId: string): Promise<void> => {
    return new Promise(resolve => {
      // TODO: replace with real API
      const timer = setTimeout(() => {
        setIntegrations(prev =>
          prev.map(i =>
            i.id === integrationId ? { ...i, lastSynced: Date.now() } : i
          )
        );
        resolve();
      }, 1000);

      return () => clearTimeout(timer);
    });
  };

  const toggleFeature = async (
    integrationId: string,
    featureId: string,
    enabled: boolean
  ): Promise<void> => {
    return new Promise(resolve => {
      // TODO: replace with real API
      setIntegrations(prev =>
        prev.map(i =>
          i.id === integrationId
            ? {
                ...i,
                features: i.features.map(f =>
                  f.id === featureId ? { ...f, enabled } : f
                ),
              }
            : i
        )
      );
      resolve();
    });
  };

  return (
    <IntegrationsContext.Provider
      value={{
        integrations,
        isLoading,
        error,
        connect,
        disconnect,
        sync,
        toggleFeature,
      }}>
      {children}
    </IntegrationsContext.Provider>
  );
}

export function useIntegrationsContext() {
  const context = useContext(IntegrationsContext);
  if (!context) {
    throw new Error('useIntegrationsContext must be used within IntegrationsProvider');
  }
  return context;
}
