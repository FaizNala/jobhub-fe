import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Check, Lock, Printer, Share2 } from 'lucide-react-native';
import { Colors, Fonts, Radius, SurfacePresets } from '@/constants/theme';
import { Body, Heading, Label, Text } from '@/components/atoms/typography';
import type { CandidateProfile, CvDocument, CvTemplateId } from '../cv.types';
import {
  CV_TEMPLATES,
  getCvTemplateSpec,
  mergeProfileWithDocument,
} from '../cv-templates';
import { exportResumePdf, shareResumePdf } from '../cv-pdf.service';
import { CvA4WebPreview } from './cv-a4-web-preview';

export interface CvTemplatePickerProps {
  selectedId: CvTemplateId;
  allowedTemplates: CvTemplateId[];
  layout?: 'strip' | 'grid';
  onSelect: (id: CvTemplateId) => void;
}

export const CvTemplatePicker: React.FC<CvTemplatePickerProps> = ({
  selectedId,
  allowedTemplates,
  layout = 'strip',
  onSelect,
}) => {
  const buttons = CV_TEMPLATES.map((tpl) => {
    const active = tpl.id === selectedId;
    const locked = !allowedTemplates.includes(tpl.id);
    return (
      <Pressable
        key={tpl.id}
        onPress={() => onSelect(tpl.id)}
        style={(state) => [
          layout === 'grid' ? styles.templateGridItem : styles.templatePill,
          active && styles.templatePillActive,
          Platform.OS === 'web' &&
          !active &&
          (state as { hovered?: boolean }).hovered
            ? styles.templatePillHovered
            : null,
          state.pressed && styles.pressedFade,
          Platform.OS === 'web' && (state as { focused?: boolean }).focused
            ? styles.webFocusRing
            : null,
          Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
        ]}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={`${tpl.name} template${locked ? ' (Pro)' : ''}`}
      >
        {locked ? (
          <Lock size={11} color={active ? '#121212' : '#6B7065'} />
        ) : active ? (
          <Check size={11} color="#121212" strokeWidth={2.6} />
        ) : null}
        <Label
          numberOfLines={1}
          style={[
            styles.templatePillText,
            active && styles.templatePillTextActive,
          ]}
        >
          {tpl.shortLabel}
        </Label>
      </Pressable>
    );
  });

  if (layout === 'grid') {
    return (
      <View style={styles.templateGridCard}>
        <Label style={styles.templateGridLabel}>Template</Label>
        <View style={styles.templateGrid}>{buttons}</View>
      </View>
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.templateStrip}
    >
      {buttons}
    </ScrollView>
  );
};

export interface CvDocumentPreviewProps {
  profile: CandidateProfile;
  document?: CvDocument | null;
  allowedTemplates?: CvTemplateId[];
  templateIdOverride?: CvTemplateId;
  hideToolbar?: boolean;
  hideTemplateStrip?: boolean;
  onSelectTemplate?: (templateId: CvTemplateId) => void;
  onUpgradePress?: () => void;
  embedded?: boolean;
}

export const CvDocumentPreview: React.FC<CvDocumentPreviewProps> = ({
  profile,
  document,
  allowedTemplates = ['classic_ats'],
  templateIdOverride,
  hideToolbar = false,
  hideTemplateStrip = false,
  onSelectTemplate,
  onUpgradePress,
  embedded = false,
}) => {
  const { width } = useWindowDimensions();
  const isCompactPhone = width < 480;
  const [internalTemplateId, setInternalTemplateId] = useState<CvTemplateId>(
    document?.templateId ?? 'classic_ats'
  );
  const docKey = `${document?.id ?? ''}:${document?.templateId ?? 'classic_ats'}`;
  const [lastDocKey, setLastDocKey] = useState<string>(docKey);
  const [exported, setExported] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [paperWidth, setPaperWidth] = useState<number>(0);
  const [a4PageCount, setA4PageCount] = useState<number>(1);
  const useExactA4WebPreview = Platform.OS === 'web' && !isCompactPhone;

  if (docKey !== lastDocKey) {
    setLastDocKey(docKey);
    setInternalTemplateId(document?.templateId ?? 'classic_ats');
  }

  const previewTemplateId = templateIdOverride ?? internalTemplateId;
  const effectiveProfile = mergeProfileWithDocument(profile, document);
  const spec = getCvTemplateSpec(previewTemplateId);
  const isTemplateAllowed = allowedTemplates.includes(previewTemplateId);

  const handleChooseTemplate = (id: CvTemplateId) => {
    Haptics.selectionAsync().catch(() => {});
    setInternalTemplateId(id);
    if (allowedTemplates.includes(id) && onSelectTemplate && document && !document.isReadOnly) {
      onSelectTemplate(id);
    }
  };

  const handleExport = async () => {
    Haptics.selectionAsync().catch(() => {});
    if (!isTemplateAllowed) {
      onUpgradePress?.();
      return;
    }
    setExportError(null);
    const success =
      Platform.OS === 'web'
        ? await exportResumePdf(profile, document, previewTemplateId)
        : await shareResumePdf(profile, document, previewTemplateId);
    if (success) {
      setExported(true);
      setTimeout(() => setExported(false), 2400);
    } else {
      setExportError('Unable to export PDF on this device right now.');
    }
  };

  const contactItems = [
    effectiveProfile.location,
    effectiveProfile.contact?.phone,
    effectiveProfile.contact?.email,
    effectiveProfile.contact?.linkedin,
    effectiveProfile.contact?.github,
    effectiveProfile.contact?.portfolio,
  ].filter(Boolean);

  const hardOrFallbackSkills =
    effectiveProfile.hardSkills?.length > 0
      ? effectiveProfile.hardSkills
      : effectiveProfile.skills || [];

  const ruleStyle =
    spec.ruleStyle === 'accent'
      ? { height: 2, backgroundColor: spec.accentColor }
      : spec.ruleStyle === 'subtle'
      ? { height: 1, backgroundColor: '#C8CDC2' }
      : { height: 1, backgroundColor: '#121212' };

  const headingFontStyle =
    spec.id === 'editorial_clean'
      ? ({
          fontFamily:
            Platform.OS === 'web'
              ? "'Source Serif 4', Georgia, serif"
              : Fonts.serif,
        } as any)
      : null;

  return (
    <View style={[styles.container, embedded && styles.containerEmbedded]}>
      {!hideToolbar ? (
        <View style={styles.toolbar}>
          <Body style={styles.toolbarHint}>
            {useExactA4WebPreview && a4PageCount > 1
              ? `A4 · ${a4PageCount} pages`
              : 'A4 · 210 × 297 mm'}
          </Body>
          <Pressable
            onPress={handleExport}
            style={(state) => [
              styles.btnPrimary,
              !isTemplateAllowed && styles.btnLocked,
              (state as { hovered?: boolean }).hovered && styles.btnPrimaryHovered,
              state.pressed && styles.pressedFade,
              Platform.OS === 'web' && (state as { focused?: boolean }).focused
                ? styles.webFocusRing
                : null,
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
            ]}
            accessibilityRole="button"
            accessibilityLabel={
              !isTemplateAllowed
                ? 'Upgrade to Pro to export this template'
                : Platform.OS === 'web'
                ? 'Print or save CV as PDF'
                : 'Export CV as PDF'
            }
          >
            {!isTemplateAllowed ? (
              <Lock size={13} color="#FFFFFF" strokeWidth={2.2} />
            ) : exported ? (
              <Check size={14} color="#B8F23E" strokeWidth={2.5} />
            ) : Platform.OS === 'web' ? (
              <Printer size={14} color="#FFFFFF" strokeWidth={2.2} />
            ) : (
              <Share2 size={14} color="#FFFFFF" strokeWidth={2.2} />
            )}
            <Label style={styles.btnPrimaryText}>
              {!isTemplateAllowed
                ? 'Pro Template'
                : exported
                ? 'Ready'
                : Platform.OS === 'web'
                ? 'Print / PDF'
                : 'Export PDF'}
            </Label>
          </Pressable>
        </View>
      ) : null}

      {!hideTemplateStrip ? (
        <CvTemplatePicker
          selectedId={previewTemplateId}
          allowedTemplates={allowedTemplates}
          layout="strip"
          onSelect={handleChooseTemplate}
        />
      ) : null}

      {exportError ? (
        <View style={styles.errorBanner} accessibilityLiveRegion="polite">
          <Text style={styles.errorText}>{exportError}</Text>
        </View>
      ) : null}

      {useExactA4WebPreview ? (
        <CvA4WebPreview
          profile={profile}
          document={document}
          templateId={previewTemplateId}
          onPageCountChange={setA4PageCount}
        />
      ) : (
      <View
        nativeID="ats-cv-paper"
        onLayout={(e) => {
          const next = Math.round(e.nativeEvent.layout.width);
          if (next > 0 && next !== paperWidth) {
            setPaperWidth(next);
          }
        }}
        style={[
          styles.paper,
          isCompactPhone
            ? styles.paperCompact
            : spec.compact
            ? styles.paperA4CompactPadding
            : styles.paperA4Padding,
          spec.compact && styles.paperDense,
          paperWidth > 0
            ? { minHeight: Math.round(paperWidth * (297 / 210)) }
            : Platform.OS === 'web'
            ? ({ aspectRatio: '210 / 297' } as any)
            : null,
        ]}
      >
        <View
          style={[
            styles.docHeader,
            spec.headerAlign === 'left' && styles.docHeaderLeft,
            spec.headerBand && styles.docHeaderBand,
          ]}
        >
          <Heading
            style={[
              styles.docName,
              spec.compact && styles.docNameCompact,
              spec.headerAlign === 'left' && styles.textLeft,
              spec.headerBand && styles.textWhite,
              headingFontStyle,
            ]}
          >
            {effectiveProfile.fullName}
          </Heading>
          {effectiveProfile.headline ? (
            <Body
              style={[
                styles.docHeadline,
                { color: spec.headerBand ? '#B8F23E' : spec.accentColor },
                spec.headerAlign === 'left' && styles.textLeft,
              ]}
            >
              {effectiveProfile.headline}
            </Body>
          ) : null}
          <Body
            style={[
              styles.docContactLine,
              spec.headerAlign === 'left' && styles.textLeft,
              spec.headerBand && styles.textBandMuted,
            ]}
          >
            {contactItems.join('  |  ')}
          </Body>
        </View>

        {effectiveProfile.summary ? (
          <View style={styles.section}>
            <Heading
              style={[
                styles.sectionHeading,
                { color: spec.accentColor },
                headingFontStyle,
              ]}
            >
              PROFESSIONAL SUMMARY
            </Heading>
            <View style={[styles.rule, ruleStyle]} />
            <Body style={styles.bodyText}>{effectiveProfile.summary}</Body>
          </View>
        ) : null}

        {hardOrFallbackSkills.length > 0 || effectiveProfile.softSkills?.length > 0 ? (
          <View style={styles.section}>
            <Heading
              style={[
                styles.sectionHeading,
                { color: spec.accentColor },
                headingFontStyle,
              ]}
            >
              SKILLS
            </Heading>
            <View style={[styles.rule, ruleStyle]} />
            {hardOrFallbackSkills.length > 0 ? (
              <Body style={styles.skillList}>
                <Body style={styles.skillLabel}>Core Skills: </Body>
                {hardOrFallbackSkills.join(', ')}
              </Body>
            ) : null}
            {effectiveProfile.softSkills?.length > 0 ? (
              <Body style={styles.skillList}>
                <Body style={styles.skillLabel}>Soft Skills: </Body>
                {effectiveProfile.softSkills.join(', ')}
              </Body>
            ) : null}
          </View>
        ) : null}

        {effectiveProfile.experiences && effectiveProfile.experiences.length > 0 ? (
          <View style={styles.section}>
            <Heading
              style={[
                styles.sectionHeading,
                { color: spec.accentColor },
                headingFontStyle,
              ]}
            >
              WORK EXPERIENCE
            </Heading>
            <View style={[styles.rule, ruleStyle]} />
            {effectiveProfile.experiences.map((exp, expIdx) => (
              <View key={`${exp.id || 'exp'}-${expIdx}`} style={styles.entryBlock}>
                <View style={styles.entryHeaderRow}>
                  <Heading style={styles.entryRole}>{exp.role}</Heading>
                  <Body style={styles.entryPeriod}>{exp.period}</Body>
                </View>
                <View style={styles.entryHeaderRow}>
                  <Body style={[styles.entryCompany, { color: spec.accentColor }]}>
                    {exp.company}
                  </Body>
                  {exp.location ? (
                    <Body style={styles.entryLocation}>{exp.location}</Body>
                  ) : null}
                </View>

                <View style={styles.bulletsWrap}>
                  {exp.highlights.map((h, i) => (
                    <View key={i} style={styles.bulletRow}>
                      <Body style={styles.bulletSymbol}>•</Body>
                      <Body style={styles.bulletText}>{h}</Body>
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {effectiveProfile.projects && effectiveProfile.projects.length > 0 ? (
          <View style={styles.section}>
            <Heading
              style={[
                styles.sectionHeading,
                { color: spec.accentColor },
                headingFontStyle,
              ]}
            >
              PROJECTS
            </Heading>
            <View style={[styles.rule, ruleStyle]} />
            {effectiveProfile.projects.map((proj, projIdx) => (
              <View key={`${proj.id || 'proj'}-${projIdx}`} style={styles.entryBlock}>
                <View style={styles.entryHeaderRow}>
                  <View style={styles.entryTitleColumn}>
                    <Heading style={styles.entryRole}>{proj.name}</Heading>
                    <Body style={[styles.entryCompany, { color: spec.accentColor }]}>
                      {proj.role}
                    </Body>
                  </View>
                  <Body style={styles.entryPeriod}>{proj.period}</Body>
                </View>

                {proj.techStack?.length > 0 ? (
                  <Body style={styles.projectStack}>
                    Tools & Stack: {proj.techStack.join(', ')}
                  </Body>
                ) : null}

                {proj.highlights?.length > 0 ? (
                  <View style={styles.bulletsWrap}>
                    {proj.highlights.map((h, i) => (
                      <View key={i} style={styles.bulletRow}>
                        <Body style={styles.bulletSymbol}>•</Body>
                        <Body style={styles.bulletText}>{h}</Body>
                      </View>
                    ))}
                  </View>
                ) : proj.overview || proj.description ? (
                  <Body style={styles.bodyText}>{proj.overview || proj.description}</Body>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        {effectiveProfile.organizations && effectiveProfile.organizations.length > 0 ? (
          <View style={styles.section}>
            <Heading
              style={[
                styles.sectionHeading,
                { color: spec.accentColor },
                headingFontStyle,
              ]}
            >
              LEADERSHIP & ORGANIZATIONS
            </Heading>
            <View style={[styles.rule, ruleStyle]} />
            {effectiveProfile.organizations.map((org, orgIdx) => (
              <View key={`${org.id || 'org'}-${orgIdx}`} style={styles.entryBlock}>
                <View style={styles.entryHeaderRow}>
                  <Heading style={styles.entryRole}>{org.role}</Heading>
                  <Body style={styles.entryPeriod}>{org.period}</Body>
                </View>
                <Body style={[styles.entryCompany, { color: spec.accentColor }]}>
                  {org.organization}
                </Body>
                {org.highlights && org.highlights.length > 0 ? (
                  <View style={styles.bulletsWrap}>
                    {org.highlights.map((h, i) => (
                      <View key={i} style={styles.bulletRow}>
                        <Body style={styles.bulletSymbol}>•</Body>
                        <Body style={styles.bulletText}>{h}</Body>
                      </View>
                    ))}
                  </View>
                ) : org.description ? (
                  <Body style={styles.bodyText}>{org.description}</Body>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        {effectiveProfile.education && effectiveProfile.education.length > 0 ? (
          <View style={styles.section}>
            <Heading
              style={[
                styles.sectionHeading,
                { color: spec.accentColor },
                headingFontStyle,
              ]}
            >
              EDUCATION
            </Heading>
            <View style={[styles.rule, ruleStyle]} />
            {effectiveProfile.education.map((edu, eduIdx) => (
              <View key={`${edu.id || 'edu'}-${eduIdx}`} style={styles.entryBlock}>
                <View style={styles.entryHeaderRow}>
                  <Heading style={styles.entryRole}>
                    {edu.degree}
                    {edu.field ? `, ${edu.field}` : ''}
                  </Heading>
                  <Body style={styles.entryPeriod}>{edu.year}</Body>
                </View>
                <View style={styles.entryHeaderRow}>
                  <Body style={[styles.entryCompany, { color: spec.accentColor }]}>
                    {edu.school}
                  </Body>
                  {edu.gpa ? <Body style={styles.metaHonors}>GPA: {edu.gpa}</Body> : null}
                </View>
                {edu.highlights && edu.highlights.length > 0 ? (
                  <View style={styles.bulletsWrap}>
                    {edu.highlights.map((h, i) => (
                      <View key={i} style={styles.bulletRow}>
                        <Body style={styles.bulletSymbol}>•</Body>
                        <Body style={styles.bulletText}>{h}</Body>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        {effectiveProfile.certifications && effectiveProfile.certifications.length > 0 ? (
          <View style={styles.section}>
            <Heading
              style={[
                styles.sectionHeading,
                { color: spec.accentColor },
                headingFontStyle,
              ]}
            >
              CERTIFICATIONS
            </Heading>
            <View style={[styles.rule, ruleStyle]} />
            {effectiveProfile.certifications.map((cert, certIdx) => (
              <View key={`${cert.id || 'cert'}-${certIdx}`} style={styles.certRow}>
                <Body style={styles.bulletSymbol}>•</Body>
                <Body style={styles.certText}>
                  <Body style={styles.certName}>{cert.name}</Body> - {cert.issuer} ({cert.issueDate})
                </Body>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 4,
    gap: 12,
  },
  containerEmbedded: {
    marginTop: 0,
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  toolbarHint: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7065',
  },
  templateGridCard: {
    backgroundColor: Colors.light.card,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.light.border,
    padding: 16,
    gap: 10,
  },
  templateGridLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#121212',
    letterSpacing: 0.1,
  },
  templateGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  templateGridItem: {
    width: '48%' as any,
    flexGrow: 1,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
  },
  templateStrip: {
    gap: 6,
    paddingBottom: 2,
  },
  templatePill: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
  },
  templatePillHovered: {
    backgroundColor: '#F4F6F0',
  },
  templatePillActive: {
    backgroundColor: '#F0F4E8',
    borderColor: '#121212',
  },
  templatePillText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#5A5D54',
  },
  templatePillTextActive: {
    color: '#121212',
    fontWeight: '700',
  },
  btnPrimary: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#121212',
    paddingHorizontal: 14,
    borderRadius: Radius.full,
  },
  btnLocked: {
    backgroundColor: '#3A3F35',
  },
  btnPrimaryHovered: {
    opacity: 0.9,
  },
  btnPrimaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#991B1B',
  },
  paper: {
    ...SurfacePresets.cardStatic,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: 32,
    paddingVertical: 32,
    gap: 15,
  },
  paperA4Padding: {
    // Mirrors @page margin (14mm 16mm) on 210mm x 297mm A4 sheet.
    paddingHorizontal: '7.6%' as any,
    paddingVertical: '6.6%' as any,
  },
  paperA4CompactPadding: {
    // Mirrors compact @page margin (10mm 12mm) on 210mm x 297mm A4 sheet.
    paddingHorizontal: '5.7%' as any,
    paddingVertical: '4.8%' as any,
  },
  paperCompact: {
    paddingHorizontal: 18,
    paddingVertical: 20,
  },
  paperDense: {
    gap: 11,
  },
  docHeader: {
    alignItems: 'center',
    gap: 4,
    paddingBottom: 4,
  },
  docHeaderLeft: {
    alignItems: 'flex-start',
  },
  docHeaderBand: {
    backgroundColor: '#121212',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: Radius.sm,
  },
  textLeft: {
    textAlign: 'left',
  },
  textWhite: {
    color: '#FFFFFF',
  },
  textBandMuted: {
    color: '#D5DACD',
  },
  docName: {
    fontSize: 21,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  docNameCompact: {
    fontSize: 18,
  },
  docHeadline: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  docContactLine: {
    fontSize: 10.5,
    color: '#5A5D54',
    textAlign: 'center',
    marginTop: 2,
  },
  section: {
    gap: 4,
  },
  sectionHeading: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.75,
  },
  rule: {
    height: 1,
    backgroundColor: '#121212',
    marginBottom: 5,
  },
  bodyText: {
    fontSize: 11.5,
    lineHeight: 16.5,
    color: '#2C3028',
    textAlign: 'justify',
  },
  skillLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#121212',
  },
  skillList: {
    fontSize: 11.5,
    lineHeight: 16.5,
    color: '#2C3028',
    marginTop: 2,
  },
  entryBlock: {
    gap: 2,
    marginTop: 5,
  },
  entryHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
  },
  entryTitleColumn: {
    flex: 1,
  },
  entryRole: {
    fontSize: 12,
    fontWeight: '800',
    color: '#121212',
  },
  entryCompany: {
    fontSize: 11,
    fontWeight: '600',
  },
  entryMetaColumn: {
    alignItems: 'flex-end',
  },
  entryPeriod: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#5A5D54',
  },
  entryLocation: {
    fontSize: 10,
    color: '#5A5D54',
  },
  projectStack: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#5A5D54',
    marginVertical: 2,
  },
  metaHonors: {
    fontSize: 10.5,
    fontStyle: 'italic',
    color: '#5A5D54',
  },
  bulletsWrap: {
    gap: 3,
    marginTop: 3,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  bulletSymbol: {
    fontSize: 11,
    color: '#121212',
    marginTop: 1,
  },
  bulletText: {
    flex: 1,
    fontSize: 11.2,
    lineHeight: 16,
    color: '#2C3028',
    textAlign: 'justify',
  },
  certRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 3,
  },
  certText: {
    flex: 1,
    fontSize: 11.2,
    color: '#2C3028',
  },
  certName: {
    fontWeight: '700',
    color: '#121212',
  },
  pressedFade: {
    opacity: 0.82,
  },
  webFocusRing: {
    boxShadow: '0 0 0 2px rgba(18, 18, 18, 0.25)',
  } as any,
});
