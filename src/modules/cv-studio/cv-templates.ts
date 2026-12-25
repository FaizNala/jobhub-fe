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
    phone: ov.phone?.trim() ? ov.phone.trim() : base.phone,
    linkedin: ov.linkedin?.trim() ? ov.linkedin.trim() : base.linkedin,
    github: ov.github?.trim() ? ov.github.trim() : base.github,
    portfolio: ov.portfolio?.trim() ? ov.portfolio.trim() : base.portfolio,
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

export interface CvPageMetrics {
  marginVerticalMm: number;
  marginHorizontalMm: number;
  pageWidthMm: number;
  pageHeightMm: number;
}

export function getCvPageMetrics(templateId?: CvTemplateId): CvPageMetrics {
  const spec = getCvTemplateSpec(templateId);
  return spec.compact
    ? { marginVerticalMm: 10, marginHorizontalMm: 11.5, pageWidthMm: 210, pageHeightMm: 297 }
    : { marginVerticalMm: 12, marginHorizontalMm: 13, pageWidthMm: 210, pageHeightMm: 297 };
}

export function renderCvHtml(
  profile: CandidateProfile,
  doc?: CvDocument | null,
  overrideTemplateId?: CvTemplateId
): string {
  const effectiveProfile = mergeProfileWithDocument(profile, doc);
  const spec = getCvTemplateSpec(overrideTemplateId ?? doc?.templateId);
  const metrics = getCvPageMetrics(spec.id);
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

  const bodyFontSize = spec.compact ? '8.4pt' : '9pt';
  const pageMargin = `${metrics.marginVerticalMm}mm ${metrics.marginHorizontalMm}mm`;
  const sectionGap = spec.compact ? '9px' : '11px';
  const borderRule =
    spec.ruleStyle === 'accent'
      ? `1.8px solid ${spec.accentColor}`
      : spec.ruleStyle === 'subtle'
      ? '1px solid #C8CDC2'
      : '1px solid #121212';

  const headerStyles = spec.headerBand
    ? `background: #121212; color: #FFFFFF; padding: 11px 15px; border-radius: 4px; text-align: left; margin-bottom: 9px; -webkit-print-color-adjust: exact; print-color-adjust: exact;`
    : `text-align: ${spec.headerAlign}; margin-bottom: ${spec.compact ? '7px' : '10px'};`;

  const contactJustify = spec.headerAlign === 'center' && !spec.headerBand ? 'center' : 'flex-start';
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
    html, body {
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body {
      font-family: ${spec.fontFamily};
      color: #121212;
      background: #FFFFFF;
      margin: 0;
      padding: 0;
      line-height: ${spec.compact ? '1.28' : '1.36'};
      font-size: ${bodyFontSize};
    }
    .header { ${headerStyles} }
    .name {
      font-family: ${spec.headingFamily};
      font-size: ${spec.compact ? '14.5pt' : '16.5pt'};
      font-weight: 800;
      letter-spacing: ${spec.id === 'editorial_clean' ? '0.1px' : '0.25px'};
      line-height: 1.15;
      margin: 0 0 3px 0;
      color: ${nameColor};
    }
    .headline {
      font-size: ${spec.compact ? '8.6pt' : '9.4pt'};
      font-weight: 700;
      line-height: 1.28;
      color: ${headlineColor};
      margin: 0 0 4px 0;
    }
    .contacts {
      display: flex;
      flex-wrap: wrap;
      justify-content: ${contactJustify};
      column-gap: 12px;
      row-gap: 2px;
      font-size: ${spec.compact ? '7.6pt' : '8pt'};
      line-height: 1.3;
      color: ${contactColor};
    }
    .contact-item { white-space: nowrap; }
    .section { margin-top: ${sectionGap}; }
    .section-title {
      font-family: ${spec.headingFamily};
      font-size: ${spec.compact ? '8pt' : '8.7pt'};
      font-weight: 700;
      letter-spacing: ${spec.id === 'editorial_clean' ? '0.35px' : '0.65px'};
      border-bottom: ${borderRule};
      padding-bottom: 2px;
      margin: 0 0 ${spec.compact ? '4px' : '5px'} 0;
      text-transform: uppercase;
      color: ${spec.accentColor};
      break-after: avoid;
      page-break-after: avoid;
    }
    .entry-block {
      margin-bottom: ${spec.compact ? '5.5px' : '7px'};
      break-inside: auto;
      page-break-inside: auto;
    }
    .entry-block:last-child { margin-bottom: 0; }
    .entry-head {
      break-inside: avoid;
      page-break-inside: avoid;
      break-after: avoid;
      page-break-after: avoid;
    }
    .row-split { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
    .role-title { font-weight: 700; font-size: ${spec.compact ? '8.3pt' : '9pt'}; color: #121212; }
    .period { font-size: ${spec.compact ? '7.6pt' : '8pt'}; color: #4B5563; font-weight: 600; white-space: nowrap; }
    .subtitle { font-size: ${spec.compact ? '7.8pt' : '8.2pt'}; font-weight: 700; color: ${spec.accentColor}; margin-bottom: 1.5px; }
    .meta-note { font-size: ${spec.compact ? '7.5pt' : '8pt'}; color: #4B5563; margin-bottom: 1.5px; }
    .summary-copy {
      font-size: ${spec.compact ? '8pt' : '8.6pt'};
      line-height: ${spec.compact ? '1.3' : '1.38'};
      color: #2C3028;
      text-align: justify;
    }
    ul { margin: 1.5px 0 2px 0; padding-left: ${spec.compact ? '13px' : '14px'}; }
    li {
      font-size: ${spec.compact ? '7.8pt' : '8.2pt'};
      color: #2C3028;
      margin-bottom: ${spec.compact ? '1.3px' : '1.6px'};
      line-height: ${spec.compact ? '1.3' : '1.34'};
      text-align: justify;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    li:last-child { margin-bottom: 0; }
    li.cert-item { text-align: left; break-inside: avoid; page-break-inside: avoid; }
    .skills-row {
      font-size: ${spec.compact ? '7.9pt' : '8.4pt'};
      margin-bottom: 2px;
      line-height: ${spec.compact ? '1.28' : '1.35'};
      color: #2C3028;
    }
    .skills-row:last-child { margin-bottom: 0; }
    .skills-label { font-weight: 700; color: #121212; }
  </style>
</head>
<body>
  <div class="header">
    <h1 class="name">${escapeHtml(effectiveProfile.fullName)}</h1>
    ${effectiveProfile.headline ? `<div class="headline">${escapeHtml(effectiveProfile.headline)}</div>` : ''}
    <div class="contacts">${contacts.map((c) => `<span class="contact-item">${c}</span>`).join('')}</div>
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
        <div class="entry-head">
          <div class="row-split">
            <span class="role-title">${escapeHtml(e.role)}</span>
            <span class="period">${escapeHtml(e.period)}</span>
          </div>
          <div class="row-split">
            <span class="subtitle">${escapeHtml(e.company)}</span>
            <span class="period">${escapeHtml(e.location)}</span>
          </div>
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
        <div class="entry-head">
          <div class="row-split">
            <span class="role-title">${escapeHtml(p.name)}</span>
            <span class="period">${escapeHtml(p.period)}</span>
          </div>
          <div class="subtitle">${escapeHtml(p.role)}</div>
          ${p.techStack && p.techStack.length > 0 ? `<div class="meta-note">Tools &amp; Stack: ${p.techStack.map((t) => escapeHtml(t)).join(', ')}</div>` : ''}
        </div>
        ${p.highlights && p.highlights.length > 0 ? `<ul>${p.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>` : (p.overview || p.description) ? `<div class="summary-copy">${escapeHtml(p.overview || p.description)}</div>` : ''}
      </div>
    `).join('')}
  </div>` : ''}

  ${effectiveProfile.organizations && effectiveProfile.organizations.length > 0 ? `
  <div class="section">
    <div class="section-title">Leadership &amp; Organizations</div>
    ${effectiveProfile.organizations.map((o) => `
      <div class="entry-block">
        <div class="entry-head">
          <div class="row-split">
            <span class="role-title">${escapeHtml(o.role)}</span>
            <span class="period">${escapeHtml(o.period)}</span>
          </div>
          <div class="subtitle">${escapeHtml(o.organization)}</div>
        </div>
        ${o.highlights && o.highlights.length > 0 ? `<ul>${o.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>` : o.description ? `<div class="summary-copy">${escapeHtml(o.description)}</div>` : ''}
      </div>
    `).join('')}
  </div>` : ''}

  ${effectiveProfile.education && effectiveProfile.education.length > 0 ? `
  <div class="section">
    <div class="section-title">Education</div>
    ${effectiveProfile.education.map((ed) => `
      <div class="entry-block">
        <div class="entry-head">
          <div class="row-split">
            <span class="role-title">${escapeHtml(ed.degree)}${ed.field ? `, ${escapeHtml(ed.field)}` : ''}</span>
            <span class="period">${escapeHtml(ed.year)}</span>
          </div>
          <div class="row-split">
            <span class="subtitle">${escapeHtml(ed.school)}</span>
            <span class="period">${ed.gpa ? `GPA: ${escapeHtml(ed.gpa)}` : ''}</span>
          </div>
        </div>
        ${ed.highlights && ed.highlights.length > 0 ? `<ul>${ed.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>` : ''}
      </div>
    `).join('')}
  </div>` : ''}

  ${effectiveProfile.certifications && effectiveProfile.certifications.length > 0 ? `
  <div class="section">
    <div class="section-title">Certifications</div>
    <ul>
      ${effectiveProfile.certifications.map((c) => `<li class="cert-item"><strong>${escapeHtml(c.name)}</strong> - ${escapeHtml(c.issuer)} (${escapeHtml(c.issueDate)})</li>`).join('')}
    </ul>
  </div>` : ''}
</body>
</html>`.trim();
}
