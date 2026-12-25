import type { CandidateProfile, CvAuditItem, CvHealthMetrics } from './cv.types';

export function calculateCvHealth(profile: CandidateProfile): CvHealthMetrics {
  let score = 0;
  const auditItems: CvAuditItem[] = [];

  // 1. Identity & Contact (15 pts) - role-agnostic (no GitHub requirement)
  if (profile.fullName && profile.headline && profile.contact?.email) {
    score += 15;
    auditItems.push({
      type: 'strength',
      section: 'Contact Info',
      message: 'Name, headline, and verified email are complete.',
    });
  } else {
    auditItems.push({
      type: 'warning',
      section: 'Contact Info',
      message: 'Missing headline or verified contact email.',
      suggestion: 'Add your target headline, email, and phone number for recruiter reachout.',
    });
  }

  // 2. Professional Summary (15 pts)
  if (profile.summary && profile.summary.trim().length >= 80) {
    score += 15;
    auditItems.push({
      type: 'strength',
      section: 'Summary',
      message: 'Clear career pitch tailored to your target role.',
    });
  } else {
    score += 5;
    auditItems.push({
      type: 'warning',
      section: 'Summary',
      message: 'Summary is short or empty.',
      suggestion: 'Write 2-3 concise sentences covering your focus, strengths, and impact.',
    });
  }

  // 3. Work Experience (30 pts)
  const expList = profile.experiences || [];
  const totalHighlights = expList.reduce((acc, e) => acc + (e.highlights?.length || 0), 0);
  const hasQuantified = expList.some(e =>
    e.highlights.some(h => /%|\$|rp\s?\d|\d+\s?(k|m|x|jt|rb|tahun|years|customers|guests)/i.test(h))
  );
  if (expList.length >= 2 && (hasQuantified || totalHighlights >= 4)) {
    score += 30;
    auditItems.push({
      type: 'strength',
      section: 'Experience',
      message: hasQuantified
        ? 'Experience bullets highlight measurable outcomes.'
        : 'Experience history includes concrete responsibilities and results.',
    });
  } else if (expList.length >= 1 && (hasQuantified || totalHighlights >= 3)) {
    score += 24;
    auditItems.push({
      type: 'strength',
      section: 'Experience',
      message: 'Strong experience details documented for your target role.',
    });
  } else if (expList.length >= 1) {
    score += 16;
    auditItems.push({
      type: 'tip',
      section: 'Experience',
      message: 'Add more specific outcomes to your experience bullets.',
      suggestion: 'Include numbers, volume handled, quality improvements, or key results.',
    });
  } else {
    auditItems.push({
      type: 'warning',
      section: 'Experience',
      message: 'No work experience added yet.',
      suggestion: 'Add paid roles, internships, freelance work, or relevant part-time jobs.',
    });
  }

  // 4. Hard & Soft Skills (20 pts)
  const hardCount = (profile.hardSkills?.length ? profile.hardSkills : profile.skills)?.length || 0;
  const softCount = profile.softSkills?.length || 0;
  if (hardCount >= 4 && softCount >= 2) {
    score += 20;
    auditItems.push({
      type: 'strength',
      section: 'Skills Inventory',
      message: `Balanced inventory: ${hardCount} core skills and ${softCount} soft skills.`,
    });
  } else if (hardCount >= 3 || softCount >= 2) {
    score += 12;
    auditItems.push({
      type: 'tip',
      section: 'Skills Inventory',
      message: 'Add both role-specific hard skills and interpersonal soft skills.',
      suggestion: 'Include at least 4 core skills and 2 soft skills relevant to your target role.',
    });
  } else {
    score += 4;
    auditItems.push({
      type: 'warning',
      section: 'Skills Inventory',
      message: 'Skills inventory is sparse.',
      suggestion: 'Add core domain tools, methods, and collaboration strengths.',
    });
  }

  // 5. Education (10 pts)
  if (profile.education && profile.education.length >= 1) {
    score += 10;
    auditItems.push({
      type: 'strength',
      section: 'Education',
      message: 'Education background documented.',
    });
  } else {
    auditItems.push({
      type: 'tip',
      section: 'Education',
      message: 'No education or formal training listed.',
      suggestion: 'Add your degree, school, vocational program, or bootcamp.',
    });
  }

  // 6. Credentials & Proof Bonus (10 pts) - Projects OR Organizations OR Certifications
  const hasProjects = (profile.projects?.length || 0) >= 1;
  const hasOrgs = (profile.organizations?.length || 0) >= 1;
  const hasCerts = (profile.certifications?.length || 0) >= 1;
  if (hasProjects || hasOrgs || hasCerts) {
    score += 10;
    const labels = [
      hasProjects ? 'projects' : null,
      hasOrgs ? 'organizations' : null,
      hasCerts ? 'certifications' : null,
    ].filter(Boolean);
    auditItems.push({
      type: 'strength',
      section: 'Additional Proof',
      message: `Supporting credentials added (${labels.join(', ')}).`,
    });
  } else {
    auditItems.push({
      type: 'tip',
      section: 'Additional Proof',
      message: 'Adding certifications, community leadership, or projects boosts trust.',
      suggestion: 'Add whichever fits your field best (licenses, workshops, organizations, or projects).',
    });
  }

  let level: CvHealthMetrics['level'] = 'Needs Polish';
  if (score >= 90) level = 'Executive Ready';
  else if (score >= 75) level = 'Strong';
  else if (score >= 60) level = 'Good';

  let completed = 0;
  if (profile.fullName && profile.headline && profile.contact?.email) completed++;
  if (profile.summary && profile.summary.trim().length >= 80) completed++;
  if (expList.length) completed++;
  if (hardCount >= 1 || softCount >= 1) completed++;
  if (profile.education?.length) completed++;
  if (hasProjects || hasOrgs || hasCerts) completed++;

  return {
    score: Math.min(100, score),
    level,
    completedSections: completed,
    totalSections: 6,
    auditItems,
  };
}
