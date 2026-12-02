export type IntegrationId = 'gmail' | 'google_calendar' | 'google_drive' | 'linkedin' | 'notion' | 'slack';

export type IntegrationStatus = 'disconnected' | 'connected' | 'error' | 'coming_soon';

export interface Feature {
  id: string;
  name: string;
  enabled: boolean;
}

export interface Integration {
  id: IntegrationId;
  name: string;
  description: string;
  status: IntegrationStatus;
  lastSynced?: number; // timestamp in ms
  features: Feature[];
  permissions: string[];
  capabilities: string[];
  icon: 'Mail' | 'Calendar' | 'FileText' | 'Linkedin' | 'BookOpen' | 'MessageSquare';
}

export interface IntegrationsState {
  integrations: Integration[];
  isLoading: boolean;
  error: string | null;
  selectedIntegration: Integration | null;
  isSheetVisible: boolean;
  isConnecting: boolean;
  isDisconnecting: boolean;
  isSyncing: string | null; // integration id being synced
}
