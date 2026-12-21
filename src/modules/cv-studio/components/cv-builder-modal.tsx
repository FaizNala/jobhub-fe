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
  return (
    <CvBuilderModalBody
      key={`${props.profile?.id ?? 'new'}-${props.profile?.updatedAt ?? 0}`}
      {...props}
    />
  );
};

const CvBuilderModalBody: React.FC<CvBuilderModalProps> = ({
  visible,
  profile,
  onClose,
  onSave,
}) => {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const [activeTab, setActiveTab] = useState<TabKey>('identity');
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
        : ['Delivered core role responsibilities and measurable team outcomes.'];

    if (editingMode?.id) {
      setExperiences(
        experiences.map(e =>
          e.id === editingMode.id
            ? {
                ...e,
                role: expRole.trim(),
                company: expCompany.trim(),
                period: expPeriod.trim() || '2024 - Present',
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
        period: expPeriod.trim() || '2024 - Present',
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
        : ['Delivered key project milestones and measurable results.'];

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
        : ['Contributed to community initiatives and team coordination.'];

    const finalDesc = orgDesc.trim() || finalBullets[0];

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
    if (!fullName.trim() || !headline.trim()) {
      setActiveTab('identity');
      setEditingMode(null);
      setFormError('Please enter your full name and professional headline.');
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

  return (
    <AdaptiveModal
      visible={visible}
      onClose={editingMode ? handleCancelEditor : onClose}
      desktopMode="dialog"
      maxWidth={780}
      accessibilityLabel="Close CV builder modal"
      contentStyle={isDesktop ? styles.dialogSurfaceDesktop : styles.sheetSurfaceMobile}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.sheetContainer}>
          {/* Top Header */}
          <View style={styles.sheetHeader}>
            <View style={styles.headerLeft}>
              <View style={styles.stepIndicatorRow}>
                <View style={styles.stepBadgeCurrent}>
                  <Text style={styles.stepBadgeCurrentText}>
                    STEP {currentStep.stepNumber} OF 7
                  </Text>
                </View>
                <Heading style={styles.sheetTitle}>{currentStep.fullTitle}</Heading>
              </View>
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

          {/* Segmented Stepper Progress Bar (Matching Match Deck) */}
          <View
            style={[
              styles.stepperProgressWrap,
              editingMode && styles.stepperProgressWrapEditing,
            ]}>
            <View style={styles.stepperSegmentsRow} accessibilityElementsHidden>
              {STEPS.map((step, idx) => {
                const isDone = idx < currentStepIndex;
                const isCurrent = idx === currentStepIndex;
                return (
                  <View
                    key={step.id}
                    style={[
                      styles.stepperProgressSegment,
                      isDone && styles.stepperProgressSegmentDone,
                      isCurrent && styles.stepperProgressSegmentActive,
                    ]}
                  />
                );
              })}
            </View>
            <Text style={styles.stepperProgressLabel}>
              {currentStep.stepNumber} / {STEPS.length}
            </Text>
          </View>

          {/* Stepper Stage Tabs (Explore & Tracker Mechanism) - Only visible when not in sub-editor */}
          {!editingMode && (
            <View style={styles.stepperTabsContainer}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.stepperScrollView}
                contentContainerStyle={styles.stepperScrollContent}>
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
                      style={[
                        styles.stepPill,
                        isSelected ? styles.stepPillSelected : styles.stepPillDefault,
                      ]}>
                      <View
                        style={[
                          styles.stepNumBadge,
                          isSelected
                            ? styles.stepNumBadgeSelected
                            : styles.stepNumBadgeDefault,
                        ]}>
                        <Text
                          style={[
                            styles.stepNumText,
                            isSelected
                              ? styles.stepNumTextSelected
                              : styles.stepNumTextDefault,
                          ]}>
                          {step.stepNumber}
                        </Text>
                      </View>

                      <Text
                        style={[
                          styles.stepPillText,
                          isSelected
                            ? styles.stepPillTextSelected
                            : styles.stepPillTextDefault,
                        ]}>
                        {step.label}
                      </Text>

                      {count !== undefined && count > 0 ? (
                        <View
                          style={[
                            styles.stepCountBadge,
                            isSelected
                              ? styles.stepCountBadgeSelected
                              : styles.stepCountBadgeDefault,
                          ]}>
                          <Text
                            style={[
                              styles.stepCountText,
                              isSelected
                                ? styles.stepCountTextSelected
                                : styles.stepCountTextDefault,
                            ]}>
                            {count}
                          </Text>
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {/* Validation / Save Error Banner */}
          {formError ? (
            <View style={styles.formErrorBanner} accessibilityLiveRegion="polite">
              <Text style={styles.formErrorText}>{formError}</Text>
            </View>
          ) : null}

          {/* Tab Content Body */}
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

          {/* Docked Bottom Footer: Item Editor Actions OR Stepper Controls */}
          <View
            style={[
              styles.sheetFooter,
              { paddingBottom: Math.max(insets.bottom + 14, 20) },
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
              <>
                <View style={styles.footerNavRow}>
                  {currentStepIndex > 0 ? (
                    <Pressable
                      onPress={handlePrevStep}
                      style={styles.backBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Previous Step">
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

                  <Pressable
                    onPress={handleNextStep}
                    disabled={isSaving}
                    style={styles.nextBtn}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isLastStep
                        ? 'Save Dossier Changes'
                        : `Next: ${nextStep?.fullTitle}`
                    }>
                    {isSaving ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Text style={styles.nextBtnText}>
                          {isLastStep
                            ? 'Save Dossier Changes'
                            : `Next: ${nextStep?.label}`}
                        </Text>
                        {isLastStep ? (
                          <Check size={16} color="#FFFFFF" strokeWidth={2.5} />
                        ) : (
                          <ArrowRight size={16} color="#FFFFFF" strokeWidth={2.5} />
                        )}
                      </>
                    )}
                  </Pressable>
                </View>

                {!isLastStep && (
                  <Pressable
                    onPress={handleSave}
                    disabled={isSaving}
                    style={styles.quickSaveBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Save all changes and close">
                    <Text style={styles.quickSaveText}>Save & Exit</Text>
                  </Pressable>
                )}
              </>
            )}
          </View>
        </KeyboardAvoidingView>
    </AdaptiveModal>
  );
};
