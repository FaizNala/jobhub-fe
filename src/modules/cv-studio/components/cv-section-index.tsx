import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import {
  Award,
  Briefcase,
  Check,
  ChevronRight,
  FolderGit2,
  GraduationCap,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react-native';
import { Colors, Radius } from '@/constants/theme';
import { Body, Label } from '@/components/atoms/typography';
import type { CandidateProfile } from '../cv.types';
import type { TabKey } from './cv-builder-modal';

export interface CvSectionIndexProps {
  profile: CandidateProfile;
  isReadOnly?: boolean;
  onSelectSection: (step: TabKey) => void;
}

interface SectionRowDef {
  key: TabKey;
  label: string;
  meta: string;
  complete: boolean;
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
}

export const CvSectionIndex: React.FC<CvSectionIndexProps> = ({
  profile,
  isReadOnly = false,
  onSelectSection,
}) => {
  const hardCount =
    profile.hardSkills?.length > 0 ? profile.hardSkills.length : profile.skills?.length ?? 0;
  const totalSkills = hardCount + (profile.softSkills?.length ?? 0);
  const hasIdentity = Boolean(
    profile.fullName?.trim() &&
      profile.headline?.trim() &&
      profile.contact?.email?.trim()
  );
  const summaryLen = profile.summary?.trim().length ?? 0;
  const hasSummary = summaryLen >= 80;

  const rows: SectionRowDef[] = [
    {
      key: 'identity',
      label: 'Contact & Summary',
      meta:
        hasIdentity && hasSummary
          ? 'Complete'
          : hasIdentity
            ? summaryLen > 0
              ? 'Short summary'
              : 'Add summary'
            : 'Incomplete',
      complete: hasIdentity && hasSummary,
      icon: UserRound,
    },
    {
      key: 'skills',
      label: 'Skills',
      meta: totalSkills > 0 ? `${totalSkills} skills` : 'Add',
      complete: totalSkills > 0,
      icon: Sparkles,
    },
    {
      key: 'experience',
      label: 'Work Experience',
      meta:
        profile.experiences.length > 0
          ? `${profile.experiences.length} ${profile.experiences.length === 1 ? 'role' : 'roles'}`
          : 'Add',
      complete: profile.experiences.length > 0,
      icon: Briefcase,
    },
    {
      key: 'projects',
      label: 'Projects',
      meta:
        profile.projects.length > 0
          ? `${profile.projects.length} ${profile.projects.length === 1 ? 'item' : 'items'}`
          : 'Optional',
      complete: profile.projects.length > 0,
      icon: FolderGit2,
    },
    {
      key: 'education',
      label: 'Education',
      meta:
        profile.education.length > 0
          ? `${profile.education.length} ${profile.education.length === 1 ? 'entry' : 'entries'}`
          : 'Add',
      complete: profile.education.length > 0,
      icon: GraduationCap,
    },
    {
      key: 'organizations',
      label: 'Leadership',
      meta:
        profile.organizations.length > 0
          ? `${profile.organizations.length} ${profile.organizations.length === 1 ? 'entry' : 'entries'}`
          : 'Optional',
      complete: profile.organizations.length > 0,
      icon: Users,
    },
    {
      key: 'certifications',
      label: 'Certifications',
      meta:
        profile.certifications.length > 0
          ? `${profile.certifications.length} ${profile.certifications.length === 1 ? 'item' : 'items'}`
          : 'Optional',
      complete: profile.certifications.length > 0,
      icon: Award,
    },
  ];

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Label style={styles.eyebrow}>Sections</Label>
        {!isReadOnly ? <Body style={styles.hint}>Tap to edit</Body> : null}
      </View>

      <View style={styles.list}>
        {rows.map((row, idx) => {
          const IconComponent = row.icon;
          const isLast = idx === rows.length - 1;
          return (
            <Pressable
              key={row.key}
              disabled={isReadOnly}
              onPress={() => onSelectSection(row.key)}
              style={(state) => [
                styles.row,
                !isLast && styles.rowDivider,
                !isReadOnly &&
                  Platform.OS === 'web' &&
                  (state as { hovered?: boolean }).hovered &&
                  styles.rowHovered,
                !isReadOnly && state.pressed && styles.rowPressed,
                Platform.OS === 'web' && (state as { focused?: boolean }).focused
                  ? styles.focusRing
                  : null,
                Platform.OS === 'web' && !isReadOnly
                  ? ({ cursor: 'pointer' } as any)
                  : null,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${row.label}, ${row.meta}`}
            >
              <View style={styles.rowLeft}>
                <View style={[styles.iconWrap, row.complete && styles.iconWrapDone]}>
                  {row.complete ? (
                    <Check size={12} color="#2F4F00" strokeWidth={2.6} />
                  ) : (
                    <IconComponent size={13} color="#5A5D54" strokeWidth={1.9} />
                  )}
                </View>
                <Body style={styles.rowLabel} numberOfLines={1}>
                  {row.label}
                </Body>
              </View>

              <View style={styles.rowRight}>
                <Body
                  style={[styles.rowMeta, row.complete && styles.rowMetaDone]}
                  numberOfLines={1}
                >
                  {row.meta}
                </Body>
                {!isReadOnly ? (
                  <ChevronRight size={14} color="#8E9487" strokeWidth={2} />
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.light.card,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.light.border,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    color: '#121212',
    letterSpacing: 0.1,
  },
  hint: {
    fontSize: 11.5,
    color: '#6B7065',
  },
  list: {
    paddingBottom: 4,
  },
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: 'transparent',
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#F0F2EC',
  },
  rowHovered: {
    backgroundColor: '#F7F8F5',
  },
  rowPressed: {
    backgroundColor: '#EFF2EB',
  },
  rowLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F4F6F0',
    flexShrink: 0,
  },
  iconWrapDone: {
    backgroundColor: '#E8F3D1',
  },
  rowLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#121212',
    flexShrink: 1,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  rowMeta: {
    fontSize: 12,
    color: '#6B7065',
    fontVariant: ['tabular-nums'],
  },
  rowMetaDone: {
    color: '#343830',
    fontWeight: '500',
  },
  focusRing: {
    boxShadow: 'inset 0 0 0 2px rgba(18, 18, 18, 0.28)',
  } as any,
});
