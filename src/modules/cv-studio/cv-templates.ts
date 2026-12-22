import type {
  CandidateProfile,
  ContactInfo,
  CvDocument,
  CvTemplateId,
} from './cv.types';

export interface CvTemplateSpec {
  id: CvTemplateId;
  name: string;
  shortLabel: string;
  isPro: boolean;
  accentColor: string;
  headerAlign: 'center' | 'left';
  fontFamily: string;
  headingFamily: string;
  compact: boolean;
  headerBand: boolean;
  ruleStyle: 'solid' | 'accent' | 'subtle';
}

export const CV_TEMPLATES: CvTemplateSpec[] = [
  {
    id: 'classic_ats',
    name: 'Classic ATS',
    shortLabel: 'Classic',
    isPro: false,
    accentColor: '#2F4F00',
    headerAlign: 'center',
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif",
    headingFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    compact: false,
    headerBand: false,
    ruleStyle: 'solid',
  },
  {
    id: 'modern_executive',
    name: 'Modern Executive',
    shortLabel: 'Executive',
    isPro: true,
    accentColor: '#121212',
    headerAlign: 'left',
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif",
    headingFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    compact: false,
    headerBand: true,
    ruleStyle: 'accent',
  },
  {
    id: 'compact_technical',
    name: 'Compact Technical',
    shortLabel: 'Technical',
    isPro: true,
    accentColor: '#1F3A14',
    headerAlign: 'left',
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif",
    headingFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    compact: true,
    headerBand: false,
    ruleStyle: 'subtle',
  },
  {
    id: 'editorial_clean',
    name: 'Editorial Clean',
    shortLabel: 'Editorial',
    isPro: true,
    accentColor: '#3A3F35',
    headerAlign: 'left',
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif",
    headingFamily: "'Source Serif 4', Georgia, 'Times New Roman', serif",
    compact: false,
    headerBand: false,
    ruleStyle: 'subtle',
  },
];

export function getCvTemplateSpec(templateId?: CvTemplateId): CvTemplateSpec {
  return CV_TEMPLATES.find((t) => t.id === templateId) ?? CV_TEMPLATES[0];
}

export function resolveEffectiveContact(
  profile: CandidateProfile,
  doc?: CvDocument | null
): ContactInfo {
  const base: ContactInfo = {
    email: profile.contact?.email ?? '',
    location: profile.contact?.location || profile.location || '',
    phone: profile.contact?.phone,
    portfolio: profile.contact?.portfolio,
    github: profile.contact?.github,
    linkedin: profile.contact?.linkedin,
  };
  const ov = doc?.contactOverride;
  if (!ov) return base;

  const resolved: ContactInfo = {
    email: ov.email?.trim() ? ov.email.trim() : base.email,
    location: ov.location?.trim() ? ov.location.trim() : base.location,
    phone: ov.phone !== undefined ? ov.phone : base.phone,
    linkedin: ov.linkedin !== undefined ? ov.linkedin : base.linkedin,
    github: ov.github !== undefined ? ov.github : base.github,
    portfolio: ov.portfolio !== undefined ? ov.portfolio : base.portfolio,
  };
  if (ov.showGitHub === false) {
    resolved.github = undefined;
  }
  if (ov.showPortfolio === false) {
    resolved.portfolio = undefined;
  }
  return resolved;
}

export function mergeProfileWithDocument(
  profile: CandidateProfile,
  doc?: CvDocument | null
): CandidateProfile {
  if (!doc) return profile;
  const effectiveContact = resolveEffectiveContact(profile, doc);
  return {
    ...profile,
    contact: effectiveContact,
    location: effectiveContact.location || profile.location,
    headline: doc.headline,
    summary: doc.summary,
    skills: doc.skills,
    hardSkills: doc.hardSkills,
    softSkills: doc.softSkills,
    experiences: doc.experiences,
    projects: doc.projects,
    organizations: doc.organizations,
    education: doc.education,
    certifications: doc.certifications,
    updatedAt: doc.updatedAt,
  };
}

function escapeHtml(value?: string | null): string {
  if (!value) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderCvHtml(
  profile: CandidateProfile,
  doc?: CvDocument | null,
  overrideTemplateId?: CvTemplateId
): string {
  const effectiveProfile = mergeProfileWithDocument(profile, doc);
  const spec = getCvTemplateSpec(overrideTemplateId ?? doc?.templateId);
  const contact = effectiveProfile.contact;

  const contacts = [
    effectiveProfile.location,
    contact?.phone,
    contact?.email,
    contact?.linkedin,
    contact?.github,
    contact?.portfolio,
  ]
    .filter(Boolean)
    .map((c) => escapeHtml(c));

  const hardOrFallbackSkills =
    effectiveProfile.hardSkills && effectiveProfile.hardSkills.length > 0
      ? effectiveProfile.hardSkills
      : effectiveProfile.skills || [];

  const bodyFontSize = spec.compact ? '9pt' : '9.8pt';
  const pageMargin = spec.compact ? '10mm 12mm' : '14mm 16mm';
  const sectionGap = spec.compact ? '9px' : '13px';
  const borderRule =
    spec.ruleStyle === 'accent'
      ? `2px solid ${spec.accentColor}`
      : spec.ruleStyle === 'subtle'
      ? '1px solid #C8CDC2'
      : '1px solid #121212';

  const headerStyles = spec.headerBand
    ? `background: #121212; color: #FFFFFF; padding: 14px 16px; border-radius: 4px; text-align: left; margin-bottom: 12px;`
    : `text-align: ${spec.headerAlign}; margin-bottom: ${spec.compact ? '10px' : '14px'};`;

  const nameColor = spec.headerBand ? '#FFFFFF' : '#121212';
  const headlineColor = spec.headerBand ? '#B8F23E' : spec.accentColor;
  const contactColor = spec.headerBand ? '#D5DACD' : '#4B5563';

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(effectiveProfile.fullName || 'Candidate')} - ${escapeHtml(doc?.title || 'Resume')}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Plus+Jakarta+Sans:wght@700;800&family=Source+Serif+4:wght@600;700&display=swap');
    @page { size: A4; margin: ${pageMargin}; }
    * { box-sizing: border-box; }
    body {
      font-family: ${spec.fontFamily};
      color: #121212;
      background: #FFFFFF;
      margin: 0;
      padding: 0;
      line-height: ${spec.compact ? '1.35' : '1.45'};
      font-size: ${bodyFontSize};
    }
    .header { ${headerStyles} }
    .name {
      font-family: ${spec.headingFamily};
      font-size: ${spec.compact ? '16pt' : '18.5pt'};
      font-weight: 800;
      letter-spacing: ${spec.id === 'editorial_clean' ? '0.1px' : '0.35px'};
      margin: 0 0 4px 0;
      color: ${nameColor};
    }
    .headline {
      font-size: ${spec.compact ? '9.5pt' : '10.5pt'};
      font-weight: 700;
      color: ${headlineColor};
      margin: 0 0 5px 0;
    }
    .contacts { font-size: 8.2pt; color: ${contactColor}; }
    .section { margin-top: ${sectionGap}; }
    .section-title {
      font-family: ${spec.headingFamily};
      font-size: ${spec.compact ? '8.5pt' : '9.2pt'};
      font-weight: 700;
      letter-spacing: ${spec.id === 'editorial_clean' ? '0.4px' : '0.75px'};
      border-bottom: ${borderRule};
      padding-bottom: 2.5px;
      margin: 0 0 6px 0;
      text-transform: uppercase;
      color: ${spec.accentColor};
    }
    .entry-block { margin-bottom: ${spec.compact ? '6px' : '8px'}; break-inside: avoid; page-break-inside: avoid; }
    .row-split { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
    .role-title { font-weight: 700; font-size: ${spec.compact ? '8.8pt' : '9.4pt'}; color: #121212; }
    .period { font-size: 8.2pt; color: #4B5563; font-weight: 600; white-space: nowrap; }
    .subtitle { font-size: 8.3pt; font-weight: 700; color: ${spec.accentColor}; margin-bottom: 2px; }
    .meta-note { font-size: 7.8pt; color: #4B5563; margin-bottom: 2px; }
    .summary-copy { font-size: ${spec.compact ? '8.4pt' : '9pt'}; color: #2C3028; }
    ul { margin: 2.5px 0 5px 0; padding-left: 16px; }
    li { font-size: ${spec.compact ? '8.2pt' : '8.6pt'}; color: #2C3028; margin-bottom: 1.8px; line-height: 1.38; }
    .skills-row { font-size: ${spec.compact ? '8.2pt' : '8.6pt'}; margin-bottom: 3px; line-height: 1.38; color: #2C3028; }
    .skills-label { font-weight: 700; color: #121212; }
  </style>
</head>
<body>
  <div class="header">
    <h1 class="name">${escapeHtml(effectiveProfile.fullName)}</h1>
    ${effectiveProfile.headline ? `<div class="headline">${escapeHtml(effectiveProfile.headline)}</div>` : ''}
    <div class="contacts">${contacts.join(' &nbsp;|&nbsp; ')}</div>
  </div>

  ${effectiveProfile.summary ? `
  <div class="section">
    <div class="section-title">Professional Summary</div>
    <div class="summary-copy">${escapeHtml(effectiveProfile.summary)}</div>
  </div>` : ''}

  ${(hardOrFallbackSkills.length > 0 || (effectiveProfile.softSkills?.length ?? 0) > 0) ? `
  <div class="section">
    <div class="section-title">Skills</div>
    ${hardOrFallbackSkills.length > 0 ? `<div class="skills-row"><span class="skills-label">Core Skills:</span> ${hardOrFallbackSkills.map((s) => escapeHtml(s)).join(', ')}</div>` : ''}
    ${effectiveProfile.softSkills && effectiveProfile.softSkills.length > 0 ? `<div class="skills-row"><span class="skills-label">Soft Skills:</span> ${effectiveProfile.softSkills.map((s) => escapeHtml(s)).join(', ')}</div>` : ''}
  </div>` : ''}

  ${effectiveProfile.experiences && effectiveProfile.experiences.length > 0 ? `
  <div class="section">
    <div class="section-title">Work Experience</div>
    ${effectiveProfile.experiences.map((e) => `
      <div class="entry-block">
        <div class="row-split">
          <span class="role-title">${escapeHtml(e.role)}</span>
          <span class="period">${escapeHtml(e.period)}</span>
        </div>
        <div class="row-split">
          <span class="subtitle">${escapeHtml(e.company)}</span>
          <span class="period">${escapeHtml(e.location)}</span>
        </div>
        ${e.highlights && e.highlights.length > 0 ? `<ul>${e.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>` : ''}
      </div>
    `).join('')}
  </div>` : ''}

  ${effectiveProfile.projects && effectiveProfile.projects.length > 0 ? `
  <div class="section">
    <div class="section-title">Projects</div>
    ${effectiveProfile.projects.map((p) => `
      <div class="entry-block">
        <div class="row-split">
          <span class="role-title">${escapeHtml(p.name)}</span>
          <span class="period">${escapeHtml(p.period)}</span>
        </div>
        <div class="subtitle">${escapeHtml(p.role)}</div>
        ${p.techStack && p.techStack.length > 0 ? `<div class="meta-note">Tools &amp; Stack: ${p.techStack.map((t) => escapeHtml(t)).join(', ')}</div>` : ''}
        ${p.highlights && p.highlights.length > 0 ? `<ul>${p.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>` : (p.overview || p.description) ? `<div class="summary-copy">${escapeHtml(p.overview || p.description)}</div>` : ''}
      </div>
    `).join('')}
  </div>` : ''}

  ${effectiveProfile.organizations && effectiveProfile.organizations.length > 0 ? `
  <div class="section">
    <div class="section-title">Leadership &amp; Organizations</div>
    ${effectiveProfile.organizations.map((o) => `
      <div class="entry-block">
        <div class="row-split">
          <span class="role-title">${escapeHtml(o.role)}</span>
          <span class="period">${escapeHtml(o.period)}</span>
        </div>
        <div class="subtitle">${escapeHtml(o.organization)}</div>
        ${o.highlights && o.highlights.length > 0 ? `<ul>${o.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>` : o.description ? `<div class="summary-copy">${escapeHtml(o.description)}</div>` : ''}
      </div>
    `).join('')}
  </div>` : ''}

  ${effectiveProfile.education && effectiveProfile.education.length > 0 ? `
  <div class="section">
    <div class="section-title">Education</div>
    ${effectiveProfile.education.map((ed) => `
      <div class="entry-block">
        <div class="row-split">
          <span class="role-title">${escapeHtml(ed.degree)}${ed.field ? `, ${escapeHtml(ed.field)}` : ''}</span>
          <span class="period">${escapeHtml(ed.year)}</span>
        </div>
        <div class="row-split">
          <span class="subtitle">${escapeHtml(ed.school)}</span>
          <span class="period">${ed.gpa ? `GPA: ${escapeHtml(ed.gpa)}` : ''}</span>
        </div>
        ${ed.highlights && ed.highlights.length > 0 ? `<ul>${ed.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>` : ''}
      </div>
    `).join('')}
  </div>` : ''}

  ${effectiveProfile.certifications && effectiveProfile.certifications.length > 0 ? `
  <div class="section">
    <div class="section-title">Certifications</div>
    <ul>
      ${effectiveProfile.certifications.map((c) => `<li><strong>${escapeHtml(c.name)}</strong> - ${escapeHtml(c.issuer)} (${escapeHtml(c.issueDate)})</li>`).join('')}
    </ul>
  </div>` : ''}
</body>
</html>`.trim();
}
