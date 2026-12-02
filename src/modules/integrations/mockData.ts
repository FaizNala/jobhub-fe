import { Integration } from './types';

export const MOCK_INTEGRATIONS: Integration[] = [
  {
    id: 'gmail',
    name: 'Gmail',
    description: 'Detect recruiter emails and auto-update your pipeline stage.',
    status: 'disconnected',
    features: [
      { id: 'detect_invites', name: 'Auto-detect interview invites', enabled: false },
      { id: 'draft_emails', name: 'Draft follow-up emails', enabled: false },
    ],
    permissions: [
      'Read your emails',
      'Identify recruiter patterns',
      'Never share your data with third parties',
    ],
    capabilities: [
      'Automatically detect interview invitations',
      'Suggest follow-up email templates',
      'Update pipeline stage based on email content',
    ],
    icon: 'Mail',
  },
  {
    id: 'google_calendar',
    name: 'Google Calendar',
    description: 'Sync interview dates and get reminders for each stage.',
    status: 'connected',
    lastSynced: Date.now() - 5 * 60 * 1000, // 5 minutes ago
    features: [
      { id: 'create_events', name: 'Create events for interviews', enabled: true },
      { id: 'daily_reminder', name: 'Daily agenda reminder', enabled: true },
    ],
    permissions: [
      'Read and create calendar events',
      'Send you reminders',
      'Access only interview-related events',
    ],
    capabilities: [
      'Create calendar events for scheduled interviews',
      'Send daily agenda with upcoming interviews',
      'Set automatic reminders before interviews',
    ],
    icon: 'Calendar',
  },
  {
    id: 'google_drive',
    name: 'Google Drive',
    description: 'Import your CV and export tailored versions.',
    status: 'error',
    features: [
      { id: 'import_cv', name: 'Import CV files', enabled: false },
      { id: 'export_cv', name: 'Export tailored CVs', enabled: false },
    ],
    permissions: [
      'Read your CV files',
      'Create new CV versions',
      'Store CV versions in your Drive',
    ],
    capabilities: [
      'Import your master CV from Google Drive',
      'Create and export tailored CV versions',
      'Auto-save versions with timestamp',
    ],
    icon: 'FileText',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    description: 'Sync your profile and discover curated opportunities.',
    status: 'coming_soon',
    features: [
      { id: 'sync_profile', name: 'Sync profile information', enabled: false },
      { id: 'discover_jobs', name: 'Discover job matches', enabled: false },
    ],
    permissions: [
      'Read your LinkedIn profile',
      'Access job recommendations',
    ],
    capabilities: [
      'Sync your profile to JobHub',
      'Get job recommendations from LinkedIn',
    ],
    icon: 'Linkedin',
  },
  {
    id: 'notion',
    name: 'Notion',
    description: 'Sync interview notes and prepare for each conversation.',
    status: 'coming_soon',
    features: [
      { id: 'sync_notes', name: 'Sync interview notes', enabled: false },
      { id: 'prep_docs', name: 'Company prep documents', enabled: false },
    ],
    permissions: [
      'Read your Notion workspace',
      'Create interview prep pages',
    ],
    capabilities: [
      'Sync interview notes from Notion',
      'Create company prep documents',
    ],
    icon: 'BookOpen',
  },
  {
    id: 'slack',
    name: 'Slack',
    description: 'Get JobHub alerts and updates directly in Slack.',
    status: 'coming_soon',
    features: [
      { id: 'send_alerts', name: 'Send job alerts', enabled: false },
      { id: 'send_updates', name: 'Send stage updates', enabled: false },
    ],
    permissions: [
      'Send you Slack messages',
      'Post in your selected channel',
    ],
    capabilities: [
      'Send new job alerts to Slack',
      'Notify you of pipeline stage changes',
    ],
    icon: 'MessageSquare',
  },
];
