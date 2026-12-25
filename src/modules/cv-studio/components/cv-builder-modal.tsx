import React, { useState, useEffect } from 'react';
import {
  View,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  X,
  Check,
  ArrowRight,
  ChevronLeft,
} from 'lucide-react-native';
import { AdaptiveModal } from '@/components/organisms/adaptive-modal';
import { useResponsive } from '@/hooks/use-responsive';
import { Heading, Body, Text } from '@/components/atoms/typography';
import {
  CandidateProfile,
  UpdateProfileDto,
  WorkExperience,
  ProjectItem,
  OrganizationItem,
  Education,
  CertificationItem,
} from '../cv.types';
import { cvBuilderStyles as styles } from './cv-builder-modal.styles';
import { IdentityTab, SkillsTab } from './cv-builder-identity-skills-tab';
import { ExperienceTab, ProjectsTab } from './cv-builder-experience-projects-tab';
import {
  CertificationsTab,
  EducationTab,
  OrganizationsTab,
} from './cv-builder-credentials-tab';

export interface CvBuilderModalProps {
  visible: boolean;
  profile: CandidateProfile | null;
  documentId?: string;
  initialStep?: TabKey;
  isPrimary?: boolean;
  isTailored?: boolean;
  onClose: () => void;
  onSave: (dto: UpdateProfileDto) => Promise<void>;
}

export type TabKey =
  | 'identity'
  | 'skills'
  | 'experience'
  | 'projects'
  | 'education'
  | 'organizations'
  | 'certifications';

interface StepDefinition {
  id: TabKey;
  stepNumber: number;
  label: string;
  fullTitle: string;
  description: string;
}

const STEPS: StepDefinition[] = [
  {
    id: 'identity',
    stepNumber: 1,
    label: 'Contact',
    fullTitle: 'Contact & Pitch',
    description: 'Personal identity, verified contacts, and executive summary.',
  },
  {
    id: 'skills',
    stepNumber: 2,
    label: 'Skills',
    fullTitle: 'Core & Soft Skills',
    description: 'Domain tools, specialized competencies, and leadership strengths.',
  },
  {
    id: 'experience',
    stepNumber: 3,
    label: 'Experience',
    fullTitle: 'Work Experience',
    description: 'Career positions with measurable outcomes and responsibilities.',
  },
  {
    id: 'projects',
    stepNumber: 4,
    label: 'Projects',
    fullTitle: 'Featured Projects',
    description: 'Key initiatives, portfolios, and notable deliverables.',
  },
  {
    id: 'education',
    stepNumber: 5,
    label: 'Education',
    fullTitle: 'Formal Education',
    description: 'Academic degrees, institutions, and honors.',
  },
  {
    id: 'organizations',
    stepNumber: 6,
    label: 'Community',
    fullTitle: 'Leadership & Community',
    description: 'Extracurricular leadership, volunteering, and professional groups.',
  },
  {
    id: 'certifications',
    stepNumber: 7,
    label: 'Certs',
    fullTitle: 'Certifications',
    description: 'Professional credentials, licenses, and verified courses.',
  },
];

type EditingMode =
  | { type: 'experience'; id?: string }
  | { type: 'project'; id?: string }
  | { type: 'education'; id?: string }
  | { type: 'organization'; id?: string }
  | { type: 'certification'; id?: string }
  | null;

export const CvBuilderModal: React.FC<CvBuilderModalProps> = (props) => {
  if (!props.visible) return null;
  // Key on stable ID + initialStep so background refetches never wipe unsaved form edits.
  return (
    <CvBuilderModalBody
      key={`${props.documentId ?? props.profile?.id ?? 'new'}:${props.initialStep ?? 'identity'}`}
      {...props}
    />
  );
};

const CvBuilderModalBody: React.FC<CvBuilderModalProps> = ({
  visible,
  profile,
  initialStep = 'identity',
  isPrimary = true,
  isTailored = false,
  onClose,
  onSave,
}) => {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const [activeTab, setActiveTab] = useState<TabKey>(initialStep);
  const [editingMode, setEditingMode] = useState<EditingMode>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [headline, setHeadline] = useState(profile?.headline || '');
  const [location, setLocation] = useState(profile?.location || '');
  const [email, setEmail] = useState(profile?.contact?.email || '');
  const [phone, setPhone] = useState(profile?.contact?.phone || '');
  const [portfolio, setPortfolio] = useState(profile?.contact?.portfolio || '');
  const [github, setGithub] = useState(profile?.contact?.github || '');
  const [linkedin, setLinkedin] = useState(profile?.contact?.linkedin || '');
  const [summary, setSummary] = useState(profile?.summary || '');

  const [hardSkills, setHardSkills] = useState<string[]>(
    profile?.hardSkills || profile?.skills || []
  );
  const [newHardSkill, setNewHardSkill] = useState('');
  const [softSkills, setSoftSkills] = useState<string[]>(profile?.softSkills || []);
  const [newSoftSkill, setNewSoftSkill] = useState('');

  const [experiences, setExperiences] = useState<WorkExperience[]>(profile?.experiences || []);
  const [expRole, setExpRole] = useState('');
  const [expCompany, setExpCompany] = useState('');
  const [expPeriod, setExpPeriod] = useState('');
  const [expLocation, setExpLocation] = useState('');
  const [expBullets, setExpBullets] = useState<string[]>([]);
  const [newBulletText, setNewBulletText] = useState('');

  const [projects, setProjects] = useState<ProjectItem[]>(profile?.projects || []);
  const [projName, setProjName] = useState('');
  const [projRole, setProjRole] = useState('');
  const [projPeriod, setProjPeriod] = useState('');
  const [projUrl, setProjUrl] = useState('');
  const [projStack, setProjStack] = useState<string[]>([]);
  const [newStackTag, setNewStackTag] = useState('');
  const [projBullets, setProjBullets] = useState<string[]>([]);
  const [newProjBulletText, setNewProjBulletText] = useState('');

  const [education, setEducation] = useState<Education[]>(profile?.education || []);
  const [eduSchool, setEduSchool] = useState('');
  const [eduDegree, setEduDegree] = useState('');
  const [eduField, setEduField] = useState('');
  const [eduYear, setEduYear] = useState('');
  const [eduGpa, setEduGpa] = useState('');
  const [eduBullets, setEduBullets] = useState<string[]>([]);
  const [newEduBulletText, setNewEduBulletText] = useState('');

  const [organizations, setOrganizations] = useState<OrganizationItem[]>(
    profile?.organizations || []
  );
  const [orgName, setOrgName] = useState('');
  const [orgRole, setOrgRole] = useState('');
  const [orgPeriod, setOrgPeriod] = useState('');
  const [orgDesc, setOrgDesc] = useState('');
  const [orgBullets, setOrgBullets] = useState<string[]>([]);
  const [newOrgBulletText, setNewOrgBulletText] = useState('');

  const [certifications, setCertifications] = useState<CertificationItem[]>(
    profile?.certifications || []
  );
  const [certName, setCertName] = useState('');
  const [certIssuer, setCertIssuer] = useState('');
  const [certDate, setCertDate] = useState('');
  const [certUrl, setCertUrl] = useState('');

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (editingMode) {
          setEditingMode(null);
          setFormError(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [editingMode, onClose, visible]);

  // Stepper state
  const currentStepIndex = STEPS.findIndex(s => s.id === activeTab);
  const currentStep = currentStepIndex >= 0 ? STEPS[currentStepIndex] : STEPS[0];
  const isFirstStep = currentStepIndex === 0;
  const isLastStep = currentStepIndex === STEPS.length - 1;
  const nextStep = !isLastStep ? STEPS[currentStepIndex + 1] : null;

  const handleNextStep = () => {
    setFormError(null);
    if (!isLastStep) {
      Haptics.selectionAsync().catch(() => {});
      setEditingMode(null);
      setActiveTab(STEPS[currentStepIndex + 1].id);
    } else {
      handleSave();
    }
  };

  const handlePrevStep = () => {
    setFormError(null);
    if (!isFirstStep) {
      Haptics.selectionAsync().catch(() => {});
      setEditingMode(null);
      setActiveTab(STEPS[currentStepIndex - 1].id);
    }
  };

  const handleSelectStep = (tabId: TabKey) => {
    Haptics.selectionAsync().catch(() => {});
    setFormError(null);
    setEditingMode(null);
    setActiveTab(tabId);
  };

  const getBadgeCount = (id: TabKey): number | undefined => {
    switch (id) {
      case 'skills':
        return hardSkills.length + softSkills.length;
      case 'experience':
        return experiences.length;
      case 'projects':
        return projects.length;
      case 'education':
        return education.length;
      case 'organizations':
        return organizations.length;
      case 'certifications':
        return certifications.length;
      default:
        return undefined;
    }
  };

  // Skill Handlers
  const handleAddHardSkill = () => {
    const s = newHardSkill.trim();
    if (!s) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!hardSkills.includes(s)) {
      setHardSkills([...hardSkills, s]);
    }
    setNewHardSkill('');
  };

  const handleRemoveHardSkill = (s: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setHardSkills(hardSkills.filter(x => x !== s));
  };

  const handleAddSoftSkill = () => {
    const s = newSoftSkill.trim();
    if (!s) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!softSkills.includes(s)) {
      setSoftSkills([...softSkills, s]);
    }
    setNewSoftSkill('');
  };

  const handleRemoveSoftSkill = (s: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setSoftSkills(softSkills.filter(x => x !== s));
  };

  // Experience Handlers
  const handleStartAddExperience = () => {
    if (isTailored) {
      setFormError('New entries must be added to your Role CV first, then re-tailor.');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setExpRole('');
    setExpCompany('');
    setExpPeriod('');
    setExpLocation(location || '');
    setExpBullets([]);
    setNewBulletText('');
    setEditingMode({ type: 'experience' });
  };

  const handleStartEditExperience = (item: WorkExperience) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setExpRole(item.role);
    setExpCompany(item.company);
    setExpPeriod(item.period);
    setExpLocation(item.location || '');
    setExpBullets([...(item.highlights || [])]);
    setNewBulletText('');
    setEditingMode({ type: 'experience', id: item.id });
  };

  const handleSaveExperience = () => {
    if (!expRole.trim() || !expCompany.trim()) {
      setFormError('Please enter both role title and company name.');
      return;
    }
    setFormError(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const finalBullets =
      expBullets.length > 0
        ? expBullets
        : newBulletText.trim()
        ? [newBulletText.trim()]
        : [];

    if (editingMode?.id) {
      setExperiences(
        experiences.map(e =>
          e.id === editingMode.id
            ? {
                ...e,
                role: expRole.trim(),
                company: expCompany.trim(),
                period: expPeriod.trim(),
                location: expLocation.trim() || location,
                highlights: finalBullets,
              }
            : e
        )
      );
    } else {
      const newExp: WorkExperience = {
        id: `exp-${Date.now()}`,
        role: expRole.trim(),
        company: expCompany.trim(),
        period: expPeriod.trim(),
        location: expLocation.trim() || location,
        highlights: finalBullets,
      };
      setExperiences([newExp, ...experiences]);
    }
    setEditingMode(null);
  };

  const handleRemoveExperience = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setExperiences(experiences.filter(e => e.id !== id));
  };

  const handleAddExpBullet = () => {
    const b = newBulletText.trim();
    if (!b) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setExpBullets([...expBullets, b]);
    setNewBulletText('');
  };

  const handleRemoveExpBullet = (index: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setExpBullets(expBullets.filter((_, i) => i !== index));
  };

  // Projects Handlers
  const handleStartAddProject = () => {
    if (isTailored) {
      setFormError('New entries must be added to your Role CV first, then re-tailor.');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setProjName('');
    setProjRole('');
    setProjPeriod('');
    setProjUrl('');
    setProjStack([]);
    setNewStackTag('');
    setProjBullets([]);
    setNewProjBulletText('');
    setEditingMode({ type: 'project' });
  };

  const handleStartEditProject = (item: ProjectItem) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setProjName(item.name);
    setProjRole(item.role);
    setProjPeriod(item.period);
    setProjUrl(item.url || '');
    setProjStack([...(item.techStack || [])]);
    setNewStackTag('');
    setProjBullets([...(item.highlights || [])]);
    setNewProjBulletText('');
    setEditingMode({ type: 'project', id: item.id });
  };

  const handleSaveProject = () => {
    if (!projName.trim() || !projRole.trim()) {
      setFormError('Please enter both project name and your role.');
      return;
    }
    setFormError(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const finalBullets =
      projBullets.length > 0
        ? projBullets
        : newProjBulletText.trim()
        ? [newProjBulletText.trim()]
        : [];

    if (editingMode?.id) {
      setProjects(
        projects.map(p =>
          p.id === editingMode.id
            ? {
                ...p,
                name: projName.trim(),
                role: projRole.trim(),
                period: projPeriod.trim() || '2024',
                url: projUrl.trim() || undefined,
                techStack: projStack,
                overview: p.overview || finalBullets[0],
                highlights: finalBullets,
              }
            : p
        )
      );
    } else {
      const newProj: ProjectItem = {
        id: `proj-${Date.now()}`,
        name: projName.trim(),
        role: projRole.trim(),
        period: projPeriod.trim() || '2024',
        url: projUrl.trim() || undefined,
        techStack: projStack,
        overview: finalBullets[0],
        highlights: finalBullets,
      };
      setProjects([newProj, ...projects]);
    }
    setEditingMode(null);
  };

  const handleRemoveProject = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setProjects(projects.filter(p => p.id !== id));
  };

  const handleAddProjBullet = () => {
    const b = newProjBulletText.trim();
    if (!b) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setProjBullets([...projBullets, b]);
    setNewProjBulletText('');
  };

  const handleRemoveProjBullet = (index: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setProjBullets(projBullets.filter((_, i) => i !== index));
  };

  const handleAddProjStack = () => {
    const t = newStackTag.trim();
    if (!t) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!projStack.includes(t)) {
      setProjStack([...projStack, t]);
    }
    setNewStackTag('');
  };

  const handleRemoveProjStack = (tag: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setProjStack(projStack.filter(t => t !== tag));
  };

  // Education Handlers
  const handleStartAddEducation = () => {
    if (isTailored) {
      setFormError('New entries must be added to your Role CV first, then re-tailor.');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setEduSchool('');
    setEduDegree('');
    setEduField('');
    setEduYear('');
    setEduGpa('');
    setEduBullets([]);
    setNewEduBulletText('');
    setEditingMode({ type: 'education' });
  };

  const handleStartEditEducation = (item: Education) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setEduSchool(item.school);
    setEduDegree(item.degree);
    setEduField(item.field || '');
    setEduYear(item.year);
    setEduGpa(item.gpa || '');
    setEduBullets([...(item.highlights || [])]);
    setNewEduBulletText('');
    setEditingMode({ type: 'education', id: item.id });
  };

  const handleAddEduBullet = () => {
    const b = newEduBulletText.trim();
    if (!b) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setEduBullets([...eduBullets, b]);
    setNewEduBulletText('');
  };

  const handleRemoveEduBullet = (index: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setEduBullets(eduBullets.filter((_, i) => i !== index));
  };

  const handleSaveEducation = () => {
    if (!eduSchool.trim() || !eduDegree.trim()) {
      setFormError('Please enter both institution and degree title.');
      return;
    }
    setFormError(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const finalBullets =
      eduBullets.length > 0
        ? eduBullets
        : newEduBulletText.trim()
        ? [newEduBulletText.trim()]
        : undefined;

    if (editingMode?.id) {
      setEducation(
        education.map(e =>
          e.id === editingMode.id
            ? {
                ...e,
                school: eduSchool.trim(),
                degree: eduDegree.trim(),
                field: eduField.trim() || undefined,
                year: eduYear.trim() || '2024',
                gpa: eduGpa.trim() || undefined,
                highlights: finalBullets,
              }
            : e
        )
      );
    } else {
      const newEdu: Education = {
        id: `edu-${Date.now()}`,
        school: eduSchool.trim(),
        degree: eduDegree.trim(),
        field: eduField.trim() || undefined,
        year: eduYear.trim() || '2024',
        gpa: eduGpa.trim() || undefined,
        highlights: finalBullets,
      };
      setEducation([newEdu, ...education]);
    }
    setEditingMode(null);
  };

  const handleRemoveEducation = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setEducation(education.filter(e => e.id !== id));
  };

  // Organization Handlers
  const handleStartAddOrganization = () => {
    if (isTailored) {
      setFormError('New entries must be added to your Role CV first, then re-tailor.');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setOrgName('');
    setOrgRole('');
    setOrgPeriod('');
    setOrgDesc('');
    setOrgBullets([]);
    setNewOrgBulletText('');
    setEditingMode({ type: 'organization' });
  };

  const handleStartEditOrganization = (item: OrganizationItem) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setOrgName(item.organization);
    setOrgRole(item.role);
    setOrgPeriod(item.period);
    setOrgDesc(item.description || '');
    setOrgBullets([...(item.highlights || (item.description ? [item.description] : []))]);
    setNewOrgBulletText('');
    setEditingMode({ type: 'organization', id: item.id });
  };

  const handleAddOrgBullet = () => {
    const b = newOrgBulletText.trim();
    if (!b) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setOrgBullets([...orgBullets, b]);
    setNewOrgBulletText('');
  };

  const handleRemoveOrgBullet = (index: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setOrgBullets(orgBullets.filter((_, i) => i !== index));
  };

  const handleSaveOrganization = () => {
    if (!orgName.trim() || !orgRole.trim()) {
      setFormError('Please enter both organization name and role.');
      return;
    }
    setFormError(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const finalBullets =
      orgBullets.length > 0
        ? orgBullets
        : newOrgBulletText.trim()
        ? [newOrgBulletText.trim()]
        : orgDesc.trim()
        ? [orgDesc.trim()]
        : [];

    const finalDesc = orgDesc.trim() || finalBullets[0] || '';

    if (editingMode?.id) {
      setOrganizations(
        organizations.map(o =>
          o.id === editingMode.id
            ? {
                ...o,
                organization: orgName.trim(),
                role: orgRole.trim(),
                period: orgPeriod.trim() || '2023 - Present',
                description: finalDesc,
                highlights: finalBullets,
              }
            : o
        )
      );
    } else {
      const newOrg: OrganizationItem = {
        id: `org-${Date.now()}`,
        organization: orgName.trim(),
        role: orgRole.trim(),
        period: orgPeriod.trim() || '2023 - Present',
        description: finalDesc,
        highlights: finalBullets,
      };
      setOrganizations([newOrg, ...organizations]);
    }
    setEditingMode(null);
  };

  const handleRemoveOrganization = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setOrganizations(organizations.filter(o => o.id !== id));
  };

  // Certification Handlers
  const handleStartAddCertification = () => {
    if (isTailored) {
      setFormError('New entries must be added to your Role CV first, then re-tailor.');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setCertName('');
    setCertIssuer('');
    setCertDate('');
    setCertUrl('');
    setEditingMode({ type: 'certification' });
  };

  const handleStartEditCertification = (item: CertificationItem) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setCertName(item.name);
    setCertIssuer(item.issuer);
    setCertDate(item.issueDate);
    setCertUrl(item.credentialUrl || '');
    setEditingMode({ type: 'certification', id: item.id });
  };

  const handleSaveCertification = () => {
    if (!certName.trim() || !certIssuer.trim()) {
      setFormError('Please enter both credential name and issuing organization.');
      return;
    }
    setFormError(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    if (editingMode?.id) {
      setCertifications(
        certifications.map(c =>
          c.id === editingMode.id
            ? {
                ...c,
                name: certName.trim(),
                issuer: certIssuer.trim(),
                issueDate: certDate.trim() || '2024',
                credentialUrl: certUrl.trim() || undefined,
              }
            : c
        )
      );
    } else {
      const newCert: CertificationItem = {
        id: `cert-${Date.now()}`,
        name: certName.trim(),
        issuer: certIssuer.trim(),
        issueDate: certDate.trim() || '2024',
        credentialUrl: certUrl.trim() || undefined,
      };
      setCertifications([newCert, ...certifications]);
    }
    setEditingMode(null);
  };

  const handleRemoveCertification = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setCertifications(certifications.filter(c => c.id !== id));
  };

  // Save All Changes (Whole Dossier)
  const handleSave = async () => {
    if ((isPrimary && !fullName.trim()) || !headline.trim()) {
      setActiveTab('identity');
      setEditingMode(null);
      setFormError(
        isPrimary
          ? 'Please enter your full name and professional headline.'
          : 'Please enter a professional headline.'
      );
      return;
    }

    setFormError(null);
    setIsSaving(true);
    try {
      await onSave({
        fullName: fullName.trim(),
        headline: headline.trim(),
        location: location.trim(),
        summary: summary.trim(),
        contact: {
          email: email.trim(),
          phone: phone.trim(),
          location: location.trim(),
          portfolio: portfolio.trim(),
          github: github.trim(),
          linkedin: linkedin.trim(),
        },
        hardSkills,
        softSkills,
        skills: [...hardSkills, ...softSkills],
        experiences,
        projects,
        education,
        organizations,
        certifications,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      onClose();
    } catch (err: any) {
      setFormError(err?.message || 'Unable to save CV changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEditor = () => {
    setEditingMode(null);
    setFormError(null);
  };

  const handleSaveCurrentEditor = () => {
    if (!editingMode) return;
    switch (editingMode.type) {
      case 'experience':
        handleSaveExperience();
        break;
      case 'project':
        handleSaveProject();
        break;
      case 'education':
        handleSaveEducation();
        break;
      case 'organization':
        handleSaveOrganization();
        break;
      case 'certification':
        handleSaveCertification();
        break;
    }
  };

  const getEditorSaveLabel = () => {
    if (!editingMode) return 'Save Changes';
    if (editingMode.id) return 'Save Changes';
    switch (editingMode.type) {
      case 'experience':
        return 'Add Experience';
      case 'project':
        return 'Add Project';
      case 'education':
        return 'Add Education';
      case 'organization':
        return 'Add Organization';
      case 'certification':
        return 'Add Certification';
    }
  };

  if (!profile) return null;

  const tailoredNotice = isTailored ? (
    <View
      style={{
        marginHorizontal: 22,
        marginTop: 12,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        backgroundColor: '#F5F7F1',
        borderWidth: 1,
        borderColor: '#C8CEC0',
      }}
    >
      <Body style={{ fontSize: 12, color: '#343830', lineHeight: 17 }}>
        Tailored CV: edit or remove entries freely. To add new roles or projects, update your Role CV first.
      </Body>
    </View>
  ) : null;

  const formContent = (
    <ScrollView
      showsVerticalScrollIndicator={true}
      style={styles.modalScroll}
      contentContainerStyle={styles.scrollBody}>
      {activeTab === 'identity' ? (
        <IdentityTab
          fullName={fullName}
          setFullName={setFullName}
          headline={headline}
          setHeadline={setHeadline}
          location={location}
          setLocation={setLocation}
          email={email}
          setEmail={setEmail}
          phone={phone}
          setPhone={setPhone}
          portfolio={portfolio}
          setPortfolio={setPortfolio}
          github={github}
          setGithub={setGithub}
          linkedin={linkedin}
          setLinkedin={setLinkedin}
          summary={summary}
          setSummary={setSummary}
          identityReadOnly={!isPrimary}
        />
      ) : null}

      {activeTab === 'skills' ? (
        <SkillsTab
          hardSkills={hardSkills}
          newHardSkill={newHardSkill}
          setNewHardSkill={setNewHardSkill}
          onAddHardSkill={handleAddHardSkill}
          onRemoveHardSkill={handleRemoveHardSkill}
          softSkills={softSkills}
          newSoftSkill={newSoftSkill}
          setNewSoftSkill={setNewSoftSkill}
          onAddSoftSkill={handleAddSoftSkill}
          onRemoveSoftSkill={handleRemoveSoftSkill}
          isTailored={isTailored}
        />
      ) : null}

      {activeTab === 'experience' ? (
        <ExperienceTab
          isEditing={editingMode?.type === 'experience'}
          editingId={editingMode?.type === 'experience' ? editingMode.id : undefined}
          experiences={experiences}
          expRole={expRole}
          setExpRole={setExpRole}
          expCompany={expCompany}
          setExpCompany={setExpCompany}
          expPeriod={expPeriod}
          setExpPeriod={setExpPeriod}
          expLocation={expLocation}
          setExpLocation={setExpLocation}
          expBullets={expBullets}
          newBulletText={newBulletText}
          setNewBulletText={setNewBulletText}
          onCancelEditor={handleCancelEditor}
          onStartAdd={handleStartAddExperience}
          onStartEdit={handleStartEditExperience}
          onRemove={handleRemoveExperience}
          onAddBullet={handleAddExpBullet}
          onRemoveBullet={handleRemoveExpBullet}
        />
      ) : null}

      {activeTab === 'projects' ? (
        <ProjectsTab
          isEditing={editingMode?.type === 'project'}
          editingId={editingMode?.type === 'project' ? editingMode.id : undefined}
          projects={projects}
          projName={projName}
          setProjName={setProjName}
          projRole={projRole}
          setProjRole={setProjRole}
          projPeriod={projPeriod}
          setProjPeriod={setProjPeriod}
          projStack={projStack}
          newStackTag={newStackTag}
          setNewStackTag={setNewStackTag}
          projBullets={projBullets}
          newProjBulletText={newProjBulletText}
          setNewProjBulletText={setNewProjBulletText}
          onCancelEditor={handleCancelEditor}
          onStartAdd={handleStartAddProject}
          onStartEdit={handleStartEditProject}
          onRemove={handleRemoveProject}
          onAddStack={handleAddProjStack}
          onRemoveStack={handleRemoveProjStack}
          onAddBullet={handleAddProjBullet}
          onRemoveBullet={handleRemoveProjBullet}
        />
      ) : null}

      {activeTab === 'education' ? (
        <EducationTab
          isEditing={editingMode?.type === 'education'}
          editingId={editingMode?.type === 'education' ? editingMode.id : undefined}
          education={education}
          eduDegree={eduDegree}
          setEduDegree={setEduDegree}
          eduSchool={eduSchool}
          setEduSchool={setEduSchool}
          eduField={eduField}
          setEduField={setEduField}
          eduYear={eduYear}
          setEduYear={setEduYear}
          eduGpa={eduGpa}
          setEduGpa={setEduGpa}
          eduBullets={eduBullets}
          newEduBulletText={newEduBulletText}
          setNewEduBulletText={setNewEduBulletText}
          onCancelEditor={handleCancelEditor}
          onStartAdd={handleStartAddEducation}
          onStartEdit={handleStartEditEducation}
          onRemove={handleRemoveEducation}
          onAddBullet={handleAddEduBullet}
          onRemoveBullet={handleRemoveEduBullet}
        />
      ) : null}

      {activeTab === 'organizations' ? (
        <OrganizationsTab
          isEditing={editingMode?.type === 'organization'}
          editingId={editingMode?.type === 'organization' ? editingMode.id : undefined}
          organizations={organizations}
          orgName={orgName}
          setOrgName={setOrgName}
          orgRole={orgRole}
          setOrgRole={setOrgRole}
          orgPeriod={orgPeriod}
          setOrgPeriod={setOrgPeriod}
          orgDesc={orgDesc}
          setOrgDesc={setOrgDesc}
          orgBullets={orgBullets}
          newOrgBulletText={newOrgBulletText}
          setNewOrgBulletText={setNewOrgBulletText}
          onCancelEditor={handleCancelEditor}
          onStartAdd={handleStartAddOrganization}
          onStartEdit={handleStartEditOrganization}
          onRemove={handleRemoveOrganization}
          onAddBullet={handleAddOrgBullet}
          onRemoveBullet={handleRemoveOrgBullet}
        />
      ) : null}

      {activeTab === 'certifications' ? (
        <CertificationsTab
          isEditing={editingMode?.type === 'certification'}
          editingId={editingMode?.type === 'certification' ? editingMode.id : undefined}
          certifications={certifications}
          certName={certName}
          setCertName={setCertName}
          certIssuer={certIssuer}
          setCertIssuer={setCertIssuer}
          certDate={certDate}
          setCertDate={setCertDate}
          certUrl={certUrl}
          setCertUrl={setCertUrl}
          onCancelEditor={handleCancelEditor}
          onStartAdd={handleStartAddCertification}
          onStartEdit={handleStartEditCertification}
          onRemove={handleRemoveCertification}
        />
      ) : null}
    </ScrollView>
  );

  const footerContent = (
    <View
      style={[
        styles.sheetFooter,
        { paddingBottom: isDesktop ? 16 : Math.max(insets.bottom + 12, 18) },
      ]}>
      {editingMode ? (
        <View style={styles.footerNavRow}>
          <Pressable
            onPress={handleCancelEditor}
            style={styles.editorCancelBtn}
            accessibilityRole="button"
            accessibilityLabel="Cancel item edit">
            <Text style={styles.editorCancelText}>Cancel</Text>
          </Pressable>
          <Pressable
            onPress={handleSaveCurrentEditor}
            style={styles.editorSaveBtn}
            accessibilityRole="button"
            accessibilityLabel={getEditorSaveLabel()}>
            <Check size={16} color="#FFFFFF" strokeWidth={2.5} />
            <Text style={styles.editorSaveText}>{getEditorSaveLabel()}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.footerNavRow}>
          {currentStepIndex > 0 ? (
            <Pressable
              onPress={handlePrevStep}
              style={styles.backBtn}
              accessibilityRole="button"
              accessibilityLabel="Previous step">
              <ChevronLeft size={16} color="#121212" strokeWidth={2.2} />
              <Text style={styles.backBtnText}>Back</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={onClose}
              style={styles.cancelBtn}
              accessibilityRole="button"
              accessibilityLabel="Cancel">
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </Pressable>
          )}

          <View style={styles.footerRightGroup}>
            {!isLastStep ? (
              <Pressable
                onPress={handleSave}
                disabled={isSaving}
                style={styles.secondarySaveBtn}
                accessibilityRole="button"
                accessibilityLabel="Save all changes and close">
                <Text style={styles.secondarySaveText}>Save</Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={handleNextStep}
              disabled={isSaving}
              style={styles.nextBtn}
              accessibilityRole="button"
              accessibilityLabel={
                isLastStep ? 'Save CV changes' : `Next: ${nextStep?.fullTitle}`
              }>
              {isSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.nextBtnText}>
                    {isLastStep ? 'Save Changes' : `Next: ${nextStep?.label}`}
                  </Text>
                  {isLastStep ? (
                    <Check size={15} color="#FFFFFF" strokeWidth={2.5} />
                  ) : (
                    <ArrowRight size={15} color="#FFFFFF" strokeWidth={2.3} />
                  )}
                </>
              )}
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );

  return (
    <AdaptiveModal
      visible={visible}
      onClose={editingMode ? handleCancelEditor : onClose}
      desktopMode="dialog"
      maxWidth={isDesktop ? 920 : 680}
      accessibilityLabel="Close CV builder modal"
      contentStyle={isDesktop ? styles.dialogSurfaceDesktop : styles.sheetSurfaceMobile}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.sheetContainer}>
        {isDesktop ? (
          <View style={styles.desktopSplitBody}>
            {/* Left Vertical 7-Step Rail */}
            <View style={styles.desktopStepRail}>
              <Text style={styles.railHeaderLabel}>SECTIONS</Text>
              {STEPS.map(step => {
                const isSelected = activeTab === step.id;
                const count = getBadgeCount(step.id);
                return (
                  <Pressable
                    key={step.id}
                    onPress={() => handleSelectStep(step.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`Step ${step.stepNumber}: ${step.fullTitle}`}
                    style={(state) => [
                      styles.railStepBtn,
                      isSelected
                        ? styles.railStepBtnActive
                        : (state as { hovered?: boolean }).hovered &&
                          styles.railStepBtnHovered,
                    ]}>
                    <View style={styles.railStepLeft}>
                      <View
                        style={[
                          styles.railStepDot,
                          isSelected && styles.railStepDotActive,
                        ]}>
                        <Text
                          style={[
                            styles.railStepDotText,
                            isSelected && styles.railStepDotTextActive,
                          ]}>
                          {step.stepNumber}
                        </Text>
                      </View>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.railStepText,
                          isSelected && styles.railStepTextActive,
                        ]}>
                        {step.label}
                      </Text>
                    </View>
                    {count !== undefined && count > 0 ? (
                      <Text style={styles.railCountBadge}>{count}</Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>

            {/* Right Form Pane */}
            <View style={styles.desktopMainPane}>
              <View style={styles.sheetHeader}>
                <View style={styles.headerLeft}>
                  <Text style={styles.stepMetaLabel}>
                    Step {currentStep.stepNumber} of {STEPS.length}
                  </Text>
                  <Heading style={styles.sheetTitle}>{currentStep.fullTitle}</Heading>
                  <Body style={styles.sheetSubtitle}>{currentStep.description}</Body>
                </View>
                <Pressable
                  onPress={onClose}
                  style={styles.closeBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Close modal">
                  <X size={18} color="#121212" />
                </Pressable>
              </View>

              {tailoredNotice}

              {formError ? (
                <View style={styles.formErrorBanner} accessibilityLiveRegion="polite">
                  <Text style={styles.formErrorText}>{formError}</Text>
                </View>
              ) : null}

              {formContent}
              {footerContent}
            </View>
          </View>
        ) : (
          <>
            {/* Mobile / Tablet Minimal Header */}
            <View style={[styles.sheetHeader, styles.sheetHeaderMobile]}>
              <View style={styles.headerLeft}>
                <Heading style={styles.sheetTitle}>{currentStep.fullTitle}</Heading>
                <Body style={styles.sheetSubtitle}>{currentStep.description}</Body>
              </View>
              <Pressable
                onPress={onClose}
                style={styles.closeBtn}
                accessibilityRole="button"
                accessibilityLabel="Close modal">
                <X size={18} color="#121212" />
              </Pressable>
            </View>

            {/* Tappable 7-Segment Step Bar (zero clipped horizontal pills) */}
            <View
              style={[
                styles.stepperProgressWrap,
                editingMode && styles.stepperProgressWrapEditing,
              ]}>
              <View style={styles.stepperSegmentsRow}>
                {STEPS.map((step, idx) => {
                  const isDone = idx < currentStepIndex;
                  const isCurrent = idx === currentStepIndex;
                  return (
                    <Pressable
                      key={step.id}
                      onPress={() => handleSelectStep(step.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Go to step ${step.stepNumber}: ${step.fullTitle}`}
                      style={styles.stepperSegmentTouch}>
                      <View
                        style={[
                          styles.stepperProgressSegment,
                          isDone && styles.stepperProgressSegmentDone,
                          isCurrent && styles.stepperProgressSegmentActive,
                        ]}
                      />
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.stepperProgressLabel}>
                {currentStep.stepNumber} / {STEPS.length}
              </Text>
            </View>

            {tailoredNotice}

            {formError ? (
              <View style={styles.formErrorBanner} accessibilityLiveRegion="polite">
                <Text style={styles.formErrorText}>{formError}</Text>
              </View>
            ) : null}

            {formContent}
            {footerContent}
          </>
        )}
      </KeyboardAvoidingView>
    </AdaptiveModal>
  );
};
