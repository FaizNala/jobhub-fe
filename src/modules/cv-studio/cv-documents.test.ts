import { describe, expect, it } from 'bun:test';
import { calculateCvHealth } from './cv-health';
import { renderCvHtml, resolveEffectiveContact } from './cv-templates';
import { mapApiCvDocument, mapApiCvDocumentList, mapApiTailorOutcome } from './cv-documents.mapper';
import type { CandidateProfile, CvDocument, CvTemplateId } from './cv.types';

const baristaProfile: CandidateProfile = {
  id: 'cand-barista',
  fullName: 'Raka Pratama',
  headline: 'Specialty Coffee Barista & Cafe Shift Lead',
  summary:
    'Hospitality-focused barista with 4 years of espresso calibration, latte art, and daily cafe floor operations serving high-volume morning rushes.',
  location: 'Bandung, Indonesia',
  contact: {
    email: 'raka@example.com',
    phone: '+62 812 0000 1234',
    location: 'Bandung, Indonesia',
    github: 'github.com/raka-old-repo',
    portfolio: 'https://raka.example.com',
  },
  preferences: {
    targetRoles: ['Barista', 'Head Barista'],
    minCompensation: 'Rp 5.000.000',
    workModels: ['On-Site'],
    targetLocations: ['Bandung'],
  },
  skills: ['Espresso Calibration', 'Latte Art', 'Pour Over', 'POS Operations'],
  hardSkills: ['Espresso Calibration', 'Latte Art', 'Pour Over', 'Inventory Management'],
  softSkills: ['Guest Hospitality', 'Team Shift Coordination'],
  experiences: [
    {
      id: 'exp-1',
      company: 'Kopi Senja',
      role: 'Senior Barista',
      period: '2022 - Present',
      location: 'Bandung',
      highlights: [
        'Prepared 220+ specialty beverages daily with consistent extraction times',
        'Reduced milk and bean waste by 18% through tighter opening par-level checks',
        'Trained 4 junior baristas on dial-in routines and hygiene compliance',
      ],
    },
    {
      id: 'exp-2',
      company: 'Ruang Seduh',
      role: 'Barista',
      period: '2020 - 2022',
      location: 'Bandung',
      highlights: [
        'Maintained espresso grinder calibration and manual brew consistency across peak hours',
        'Handled cafe opening, cash drawer reconciliation, and customer feedback logs',
      ],
    },
  ],
  projects: [],
  organizations: [],
  education: [
    {
      id: 'edu-1',
      school: 'SMK Pariwisata Bandung',
      degree: 'Hospitality Diploma',
      field: 'Food & Beverage Service',
      year: '2020',
    },
  ],
  certifications: [
    {
      id: 'cert-1',
      name: 'SCA Barista Skills Intermediate',
      issuer: 'Specialty Coffee Association',
      issueDate: '2023',
    },
  ],
  updatedAt: Date.now(),
};

describe('role-agnostic calculateCvHealth', () => {
  it('scores a strong non-tech Barista CV without GitHub or Projects at 95+', () => {
    const profileNoTech: CandidateProfile = {
      ...baristaProfile,
      contact: {
        email: 'raka@example.com',
        phone: '+62 812 0000 1234',
        location: 'Bandung, Indonesia',
      },
    };
    const health = calculateCvHealth(profileNoTech);
    expect(health.score >= 95).toBe(true);
    const messages = health.auditItems.map((i) => i.message.toLowerCase()).join(' ');
    expect(messages.includes('github')).toBe(false);
    expect(messages.includes('missing project')).toBe(false);
  });
});

describe('cv-templates rendering & contact overrides', () => {
  const templates: CvTemplateId[] = [
    'classic_ats',
    'modern_executive',
    'compact_technical',
    'editorial_clean',
  ];

  const baristaDoc: CvDocument = {
    id: '42',
    kind: 'base',
    title: 'Barista CV',
    targetRole: 'Barista',
    isPrimary: true,
    includeInMatching: true,
    templateId: 'classic_ats',
    contactOverride: {
      showGitHub: false,
      showPortfolio: false,
    },
    version: 2,
    headline: 'Specialty Barista <script>alert(1)</script>',
    summary: baristaProfile.summary,
    skills: baristaProfile.skills,
    hardSkills: baristaProfile.hardSkills,
    softSkills: baristaProfile.softSkills,
    experiences: baristaProfile.experiences,
    projects: [],
    organizations: [],
    education: baristaProfile.education,
    certifications: baristaProfile.certifications,
    isReadOnly: false,
    updatedAt: Date.now(),
  };

  it('omits GitHub and Portfolio when contactOverride disables them', () => {
    const effective = resolveEffectiveContact(baristaProfile, baristaDoc);
    expect(effective.github).toBe(undefined);
    expect(effective.portfolio).toBe(undefined);
    expect(effective.email).toBe('raka@example.com');
  });

  it('renders all 4 templates safely with HTML escaping and omitted disabled contacts', () => {
    for (const tpl of templates) {
      const html = renderCvHtml(baristaProfile, baristaDoc, tpl);
      expect(html.includes('Raka Pratama')).toBe(true);
      expect(html.includes('SCA Barista Skills Intermediate')).toBe(true);
      expect(html.includes('github.com/raka-old-repo')).toBe(false);
      expect(html.includes('https://raka.example.com')).toBe(false);
      expect(html.includes('<script>alert(1)</script>')).toBe(false);
      expect(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;')).toBe(true);
    }
  });
});

describe('cv-documents.mapper', () => {
  it('maps document lists, entitlements, and role coverage accurately', () => {
    const mapped = mapApiCvDocumentList({
      documents: [
        {
          id: 10,
          kind: 'base',
          title: 'Primary Engineer',
          target_role: 'Software Engineer',
          is_primary: true,
          include_in_matching: true,
          template_id: 'modern_executive',
          contact_override: { show_github: false, show_portfolio: true },
          version: 3,
          headline: 'Backend Engineer',
          summary: 'Go & PostgreSQL',
          skills: ['Go'],
          hard_skills: ['Go'],
          soft_skills: ['Ownership'],
          experiences: [],
          projects: [],
          organizations: [],
          education: [],
          certifications: [],
          is_read_only: false,
          updated_at: '2026-12-21T10:00:00Z',
        },
      ],
      entitlements: {
        effective_plan_slug: 'pro',
        is_pro: true,
        max_base_cvs: 5,
        allowed_templates: ['classic_ats', 'modern_executive'],
        multi_cv_matching: true,
        max_context_tokens: 64000,
      },
      active_base_count: 1,
      active_tailored_count: 2,
      role_coverage: [
        {
          role: 'Software Engineer',
          source: 'cv',
          covered_by_cv_id: 10,
          covered_by_title: 'Primary Engineer',
          is_fallback: false,
        },
        {
          role: 'Product Manager',
          source: 'exploration',
          covered_by_cv_id: 10,
          covered_by_title: 'Primary Engineer',
          is_fallback: true,
        },
      ],
      effective_discovery_roles: ['Software Engineer', 'Product Manager'],
    });

    expect(mapped.documents.length).toBe(1);
    expect(mapped.documents[0]?.id).toBe('10');
    expect(mapped.documents[0]?.templateId).toBe('modern_executive');
    expect(mapped.documents[0]?.contactOverride?.showGitHub).toBe(false);
    expect(mapped.entitlements.isPro).toBe(true);
    expect(mapped.entitlements.maxBaseCvs).toBe(5);
    expect(mapped.roleCoverage[1]?.isFallback).toBe(true);
    expect(mapped.activeTailoredCount).toBe(2);
  });

  it('maps tailor outcome with grounded report and micro-USD credit conversion', () => {
    const out = mapApiTailorOutcome({
      cv_document: {
        id: 99,
        kind: 'tailored',
        title: 'Tailored @ Acme',
        target_role: 'Backend Engineer',
        target_vacancy_id: 77,
        is_primary: false,
        include_in_matching: false,
        template_id: 'classic_ats',
        version: 1,
        headline: 'Go Engineer',
        summary: 'Summary',
        skills: ['Go'],
        hard_skills: ['Go'],
        soft_skills: [],
        experiences: [],
        projects: [],
        organizations: [],
        education: [],
        certifications: [],
        is_read_only: false,
      },
      ats_before: { score: 52, matched_keywords: ['Go'], missing_keywords: ['K8s'], suggestions: [] },
      ats_after: { score: 78, matched_keywords: ['Go'], missing_keywords: ['K8s'], suggestions: [] },
      report: {
        verified: true,
        unverified_claims: [],
        dropped_unknown_ids: ['exp-999'],
        suggested_skills_to_confirm: ['K8s'],
        rationale: 'Prioritized Go systems bullets.',
      },
      updated: false,
      model_used: 'openai/gpt-4o-mini',
      cost_micro_usd: 25000,
    });

    expect(out.cvDocument.kind).toBe('tailored');
    expect(out.cvDocument.targetVacancyId).toBe('77');
    expect(out.atsBefore.score).toBe(52);
    expect(out.atsAfter.score).toBe(78);
    expect(out.report.droppedUnknownIds).toEqual(['exp-999']);
    expect(out.costCredits).toBe(25);
  });

  it('maps tailored staleness and last_tailor_report only when present', () => {
    const withReport = mapApiCvDocument({
      id: 99,
      kind: 'tailored',
      title: 'Go Engineer @ Flip',
      target_role: 'Go Engineer',
      source_cv_id: 1,
      source_cv_version: 5,
      tailored_at: '2026-12-23T09:00:00Z',
      last_tailor_report: {
        verified: true,
        ats_before_score: 54,
        ats_after_score: 82,
        model_used: 'combo-fast',
        rationale: 'Aligned Go bullets.',
      },
      version: 2,
    });

    expect(withReport.sourceCvVersion).toBe(5);
    expect(typeof withReport.tailoredAt === 'number' && withReport.tailoredAt > 0).toBe(true);
    expect(withReport.lastTailorReport?.atsBeforeScore).toBe(54);
    expect(withReport.lastTailorReport?.atsAfterScore).toBe(82);
    expect(withReport.lastTailorReport?.modelUsed).toBe('combo-fast');

    const legacy = mapApiCvDocument({
      id: 100,
      kind: 'base',
      title: 'Base CV',
      target_role: 'Engineer',
      version: 1,
    });
    expect('sourceCvVersion' in legacy).toBe(false);
    expect('tailoredAt' in legacy).toBe(false);
    expect('lastTailorReport' in legacy).toBe(false);
  });

  it('preserves master phone and links on blank contact overrides and maps is_vacancy_active', () => {
    const resolved = resolveEffectiveContact(
      {
        ...baristaProfile,
        contact: {
          email: 'raka@example.com',
          phone: '+62 812 0000 1234',
          location: 'Bandung',
          linkedin: 'linkedin.com/in/raka',
          github: 'github.com/raka',
          portfolio: 'https://raka.example.com',
        },
      },
      mapApiCvDocument({
        id: 42,
        kind: 'base',
        title: 'Barista CV',
        target_role: 'Barista',
        version: 2,
        contact_override: {
          phone: '   ',
          linkedin: '',
          github: '',
          portfolio: '',
        },
      })
    );
    expect(resolved.phone).toBe('+62 812 0000 1234');
    expect(resolved.linkedin).toBe('linkedin.com/in/raka');
    expect(resolved.github).toBe('github.com/raka');
    expect(resolved.portfolio).toBe('https://raka.example.com');

    const closedTailored = mapApiCvDocument({
      id: 101,
      kind: 'tailored',
      title: 'Closed Role',
      target_role: 'Engineer',
      is_vacancy_active: false,
      version: 1,
    });
    expect(closedTailored.isVacancyActive).toBe(false);
  });
});
