import React from 'react';
import { View, StyleSheet, ScrollView, Pressable, Platform } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Info, ArrowLeftRight } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Job } from '../vacancies.types';
import { extractDeckRolePreview } from '../vacancies.utils';
import { Heading, Body, Label, Text } from '@/components/atoms/typography';
import { CompanyLogo } from '@/components/atoms/company-logo';
import { Radius, SurfacePresets } from '@/constants/theme';

interface MatchDeckCardProps {
  job: Job;
  score?: number;
  isDesktopWeb?: boolean;
  onPressDetails: (job: Job) => void;
}

function DeckRadialScore({ score }: { score: number }) {
  const size = 46;
  const strokeWidth = 3.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(Math.max(score, 0), 100);
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  const isStrong = progress >= 75;
  const isModerate = progress >= 50 && progress < 75;

  const strokeColor = isStrong ? '#2E6F00' : isModerate ? '#5A5D54' : '#8E9487';
  const trackColor = isStrong ? '#E2F7BE' : isModerate ? '#E6E9E0' : '#E5E7EB';
  const fillColor = isStrong ? '#F4FDE8' : isModerate ? '#F7F8F4' : '#F9FAFB';
  const textColor = isStrong ? '#1E4600' : isModerate ? '#121212' : '#4B5563';

  return (
    <View style={styles.scoreGaugeWrapper}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={trackColor}
            strokeWidth={strokeWidth}
            fill={fillColor}
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="none"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={[styles.gaugeScoreText, { color: textColor }]}>{score}%</Text>
          </View>
        </View>
      </View>
      <Label style={styles.gaugeSublabel}>CV FIT</Label>
    </View>
  );
}

export function MatchDeckCard({
  job,
  score,
  isDesktopWeb = false,
  onPressDetails,
}: MatchDeckCardProps) {
  const handleDetailsPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPressDetails(job);
  };

  const hasNumericSalary = /\d/.test(job.salary);
  const visibleTags = (job.tags ?? []).slice(0, 4);
  const preview = extractDeckRolePreview(job);
  const hasRealContent = Boolean(preview.summary || preview.requirements.length > 0);
  const matchedCvLabel =
    job.matchMeta?.matchedCvTitle && !job.matchMeta.isFallback
      ? job.matchMeta.matchedCvTitle
      : null;

  return (
    <View style={styles.cardContainer}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        contentContainerStyle={styles.cardScrollContent}>
        <View style={styles.cardMainContent}>
          {/* 1. Company Logo + Role Title + Company/Location + CV Fit Ring */}
          <View style={styles.jobHeaderGroup}>
            <CompanyLogo company={job.company} size={42} />
            <View style={styles.titleInfoCol}>
              <Heading style={styles.jobTitle} numberOfLines={2}>
                {job.title}
              </Heading>
              <View style={styles.companyRow}>
                <Text style={styles.companyName}>{job.company}</Text>
                <Text style={styles.locationText}>
                  {job.location} ({job.workplaceType})
                </Text>
              </View>
            </View>

            {typeof score === 'number' ? <DeckRadialScore score={score} /> : null}
          </View>

          {/* 2. Salary Pill, Employment Type & Top Tags */}
          <View style={styles.badgesRow}>
            <View style={hasNumericSalary ? styles.salaryPill : styles.typePill}>
              <Text style={hasNumericSalary ? styles.salaryText : styles.typeText}>
                {job.salary}
              </Text>
            </View>
            <View style={styles.typePill}>
              <Text style={styles.typeText}>{job.employmentType}</Text>
            </View>
            {visibleTags.map((tag, idx) => (
              <View key={`${tag}-${idx}`} style={styles.tagChip}>
                <Text style={styles.tagText}>{tag}</Text>
              </View>
            ))}
          </View>

          {/* 3. Real Role Overview & Requirements (or honest fallback) */}
          {hasRealContent ? (
            <View style={styles.highlightsSection}>
              {preview.summary ? (
                <View style={styles.previewGroup}>
                  <Label style={styles.sectionHeading}>ROLE OVERVIEW</Label>
                  <Body
                    style={styles.overviewText}
                    numberOfLines={preview.requirements.length > 0 ? 3 : 5}>
                    {preview.summary}
                  </Body>
                </View>
              ) : null}

              {preview.requirements.length > 0 ? (
                <View
                  style={[
                    styles.previewGroup,
                    preview.summary ? styles.previewGroupDivider : null,
                  ]}>
                  <Label style={styles.sectionHeading}>KEY REQUIREMENTS</Label>
                  {preview.requirements.map((req, idx) => (
                    <View key={`${idx}-${req.slice(0, 18)}`} style={styles.bulletRow}>
                      <View style={styles.bulletDot} />
                      <Body style={styles.bulletText} numberOfLines={2}>
                        {req}
                      </Body>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          ) : (
            <View style={styles.highlightsSection}>
              {matchedCvLabel ? (
                <Label style={styles.sectionHeading}>
                  {`Matched with ${matchedCvLabel}`}
                </Label>
              ) : null}
              <Body style={styles.overviewText}>
                Full role description was not provided by the source board. Open full details to view the original posting.
              </Body>
            </View>
          )}

          {/* 4. Interview Process */}
          {job.interviewStages && job.interviewStages.length > 0 ? (
            <View style={styles.interviewPreviewSection}>
              <Label style={styles.sectionHeading}>
                INTERVIEW PROCESS ({job.interviewStages.length} STAGES)
              </Label>
              <View style={styles.stagesTrack}>
                {job.interviewStages.map((st, idx) => (
                  <View key={st.stageNumber} style={styles.stageChip}>
                    <Text style={styles.stageNum}>{idx + 1}</Text>
                    <Text style={styles.stageName} numberOfLines={1}>
                      {st.title.replace(/\s+(Screening\s+Call|Screen|Call)\b/gi, '')}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </View>

        {/* 5. Anchored Footer Actions */}
        <View style={styles.cardFooterGroup}>
          <Pressable
            onPress={handleDetailsPress}
            style={state => [
              styles.detailsLinkBtn,
              process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                ? styles.detailsLinkHover
                : null,
              state.pressed && styles.pressedFade,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Open full job details">
            <Info size={14} color="#5A5D54" />
            <Text style={styles.detailsLinkText}>
              {isDesktopWeb ? 'Open full job details' : 'Tap for full job details'}
            </Text>
          </Pressable>

          {!isDesktopWeb ? (
            <View style={styles.swipeHintRow} pointerEvents="none">
              <ArrowLeftRight size={13} color="#5A5D54" strokeWidth={2} />
              <Text style={styles.swipeHintText}>Swipe left to pass · right to track</Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    ...SurfacePresets.cardInteractive,
    flex: 1,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  cardScrollContent: {
    flexGrow: 1,
    padding: 18,
    gap: 12,
  },
  cardMainContent: {
    gap: 13,
  },
  jobHeaderGroup: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  titleInfoCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  jobTitle: {
    fontSize: 19,
    lineHeight: 24,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: -0.4,
  },
  companyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 8,
    rowGap: 2,
    flexWrap: 'wrap',
  },
  companyName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#121212',
    letterSpacing: -0.2,
  },
  locationText: {
    fontSize: 12,
    color: '#5A5D54',
    fontWeight: '500',
  },
  scoreGaugeWrapper: {
    alignItems: 'center',
    gap: 2,
    marginTop: 2,
  },
  gaugeScoreText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
  gaugeSublabel: {
    fontSize: 8,
    fontWeight: '800',
    color: '#5A5D54',
    letterSpacing: 0.6,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  salaryPill: {
    backgroundColor: '#F7FEE7',
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#D9F99D',
  },
  salaryText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1E4600',
  },
  typePill: {
    backgroundColor: '#F4F6F0',
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#E2E6DC',
  },
  typeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#5A5D54',
  },
  tagChip: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E2E6DC',
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: Radius.full,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#4B5563',
  },
  highlightsSection: {
    ...SurfacePresets.inset,
    borderRadius: Radius.md,
    padding: 13,
    gap: 10,
  },
  previewGroup: {
    gap: 5,
  },
  previewGroupDivider: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E7EBE0',
  },
  sectionHeading: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#5A5D54',
    letterSpacing: 0.6,
  },
  overviewText: {
    fontSize: 12.5,
    color: '#374151',
    lineHeight: 18,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bulletDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#5A5D54',
    marginTop: 6,
    flexShrink: 0,
  },
  bulletText: {
    fontSize: 12,
    color: '#374151',
    lineHeight: 17,
    flex: 1,
  },
  interviewPreviewSection: {
    ...SurfacePresets.cardStatic,
    borderRadius: Radius.md,
    padding: 12,
    gap: 8,
  },
  stagesTrack: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  stageChip: {
    flexGrow: 1,
    flexBasis: '30%',
    minWidth: 96,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F4F6F0',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  stageNum: {
    fontSize: 10,
    fontWeight: '800',
    color: '#121212',
    backgroundColor: '#FFFFFF',
    width: 16,
    height: 16,
    borderRadius: 8,
    textAlign: 'center',
    lineHeight: 16,
  },
  stageName: {
    fontSize: 11,
    fontWeight: '600',
    color: '#121212',
    flex: 1,
  },
  cardFooterGroup: {
    marginTop: 'auto',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0F3E9',
    gap: 4,
  },
  detailsLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  detailsLinkHover: {
    backgroundColor: '#F4F6F0',
  },
  detailsLinkText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5A5D54',
  },
  pressedFade: {
    opacity: 0.72,
  },
  swipeHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingBottom: 2,
  },
  swipeHintText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#5A5D54',
  },
});
