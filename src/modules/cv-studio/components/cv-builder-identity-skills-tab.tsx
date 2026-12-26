import React from 'react';
import { Pressable, View } from 'react-native';
import { Plus, X } from 'lucide-react-native';
import { Label, Text, TextInput } from '@/components/atoms/typography';
import { useResponsive } from '@/hooks/use-responsive';
import { cvBuilderStyles as styles } from './cv-builder-modal.styles';

interface IdentityTabProps {
  fullName: string;
  setFullName: (value: string) => void;
  headline: string;
  setHeadline: (value: string) => void;
  location: string;
  setLocation: (value: string) => void;
  email: string;
  setEmail: (value: string) => void;
  phone: string;
  setPhone: (value: string) => void;
  portfolio: string;
  setPortfolio: (value: string) => void;
  github: string;
  setGithub: (value: string) => void;
  linkedin: string;
  setLinkedin: (value: string) => void;
  summary: string;
  setSummary: (value: string) => void;
  identityReadOnly?: boolean;
}

export function IdentityTab({
  fullName,
  setFullName,
  headline,
  setHeadline,
  location,
  setLocation,
  email,
  setEmail,
  phone,
  setPhone,
  portfolio,
  setPortfolio,
  github,
  setGithub,
  linkedin,
  setLinkedin,
  summary,
  setSummary,
  identityReadOnly = false,
}: IdentityTabProps) {
  const { isMobile } = useResponsive();
  return (
    <View style={styles.tabContent}>
      <View style={styles.editorBox}>
        {identityReadOnly ? (
          <View style={styles.inputGroup}>
            <Text style={styles.charCount}>
              Name, location, and contact details are inherited from your primary CV. Use CV Settings to override contact details for this CV.
            </Text>
          </View>
        ) : null}
        <View style={styles.inputGroup}>
          <Label style={styles.inputLabel}>FULL NAME</Label>
          <TextInput
            style={[styles.input, identityReadOnly && { opacity: 0.65 }]}
            value={fullName}
            onChangeText={setFullName}
            editable={!identityReadOnly}
            placeholder="e.g. Alex Morgan"
            placeholderTextColor="#5A5D54"
          />
        </View>

        <View style={styles.inputGroup}>
          <Label style={styles.inputLabel}>PROFESSIONAL HEADLINE</Label>
          <TextInput
            style={styles.input}
            value={headline}
            onChangeText={setHeadline}
            placeholder="e.g. Product Designer | UX Research & Design Systems"
            placeholderTextColor="#5A5D54"
          />
        </View>

        <View style={styles.inputGroup}>
          <Label style={styles.inputLabel}>PRIMARY LOCATION</Label>
          <TextInput
            style={[styles.input, identityReadOnly && { opacity: 0.65 }]}
            value={location}
            onChangeText={setLocation}
            editable={!identityReadOnly}
            placeholder="e.g. San Francisco, CA (Open to Remote)"
            placeholderTextColor="#5A5D54"
          />
        </View>

        <View style={isMobile ? styles.stackInputs : styles.rowInputs}>
          <View style={[styles.inputGroup, !isMobile && styles.rowFlexInput]}>
            <Label style={styles.inputLabel} numberOfLines={1}>
              EMAIL ADDRESS
            </Label>
            <TextInput
              style={[styles.input, identityReadOnly && { opacity: 0.65 }]}
              value={email}
              onChangeText={setEmail}
              editable={!identityReadOnly}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="e.g. alex@example.com"
              placeholderTextColor="#5A5D54"
            />
          </View>
          <View style={[styles.inputGroup, !isMobile && styles.rowFlexInput]}>
            <Label style={styles.inputLabel} numberOfLines={1}>
              PHONE NUMBER
            </Label>
            <TextInput
              style={[styles.input, identityReadOnly && { opacity: 0.65 }]}
              value={phone}
              onChangeText={setPhone}
              editable={!identityReadOnly}
              keyboardType="phone-pad"
              placeholder="e.g. +1 (555) 019-2834"
              placeholderTextColor="#5A5D54"
            />
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Label style={styles.inputLabel}>PORTFOLIO / WEBSITE URL</Label>
          <TextInput
            style={[styles.input, identityReadOnly && { opacity: 0.65 }]}
            value={portfolio}
            onChangeText={setPortfolio}
            editable={!identityReadOnly}
            autoCapitalize="none"
            placeholder="e.g. https://alexmorgan.dev"
            placeholderTextColor="#5A5D54"
          />
        </View>

        <View style={isMobile ? styles.stackInputs : styles.rowInputs}>
          <View style={[styles.inputGroup, !isMobile && styles.rowFlexInput]}>
            <Label style={styles.inputLabel} numberOfLines={1}>
              GITHUB HANDLE / URL
            </Label>
            <TextInput
              style={[styles.input, identityReadOnly && { opacity: 0.65 }]}
              value={github}
              onChangeText={setGithub}
              editable={!identityReadOnly}
              autoCapitalize="none"
              placeholder="e.g. github.com/alexmorgan"
              placeholderTextColor="#5A5D54"
            />
          </View>
          <View style={[styles.inputGroup, !isMobile && styles.rowFlexInput]}>
            <Label style={styles.inputLabel} numberOfLines={1}>
              LINKEDIN PROFILE
            </Label>
            <TextInput
              style={[styles.input, identityReadOnly && { opacity: 0.65 }]}
              value={linkedin}
              onChangeText={setLinkedin}
              editable={!identityReadOnly}
              autoCapitalize="none"
              placeholder="e.g. linkedin.com/in/alexmorgan"
              placeholderTextColor="#5A5D54"
            />
          </View>
        </View>

        <View style={styles.inputGroup}>
          <View style={styles.labelCountRow}>
            <Label style={styles.inputLabel}>PROFESSIONAL SUMMARY</Label>
            <Text style={styles.charCount}>{summary.length} / 600 chars</Text>
          </View>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={summary}
            onChangeText={t => setSummary(t.slice(0, 600))}
            placeholder="Write a concise summary highlighting your core expertise, impact, and target role..."
            placeholderTextColor="#5A5D54"
            multiline
            textAlignVertical="top"
          />
        </View>
      </View>
    </View>
  );
}

interface SkillsTabProps {
  hardSkills: string[];
  newHardSkill: string;
  setNewHardSkill: (value: string) => void;
  onAddHardSkill: () => void;
  onRemoveHardSkill: (skill: string) => void;
  softSkills: string[];
  newSoftSkill: string;
  setNewSoftSkill: (value: string) => void;
  onAddSoftSkill: () => void;
  onRemoveSoftSkill: (skill: string) => void;
  isTailored?: boolean;
}

export function SkillsTab({
  hardSkills,
  newHardSkill,
  setNewHardSkill,
  onAddHardSkill,
  onRemoveHardSkill,
  softSkills,
  newSoftSkill,
  setNewSoftSkill,
  onAddSoftSkill,
  onRemoveSoftSkill,
  isTailored = false,
}: SkillsTabProps) {
  return (
    <View style={styles.tabContent}>
      <View style={styles.editorBox}>
        {isTailored ? (
          <View style={styles.inputGroup}>
            <Text style={styles.charCount}>
              Tailored CVs can only include skills already present in your source Role CV. Edit your base CV to add new skills.
            </Text>
          </View>
        ) : null}
        <View style={styles.inputGroup}>
          <Label style={styles.inputLabel}>TECHNICAL SKILLS (HARD SKILLS)</Label>
          {!isTailored ? (
            <View style={styles.addTagRow}>
              <TextInput
                style={[styles.input, styles.rowFlexInput]}
                value={newHardSkill}
                onChangeText={setNewHardSkill}
                placeholder="e.g. SQL, Figma, Financial Modeling, Project Management"
                placeholderTextColor="#5A5D54"
                onSubmitEditing={onAddHardSkill}
              />
              <Pressable onPress={onAddHardSkill} style={styles.addTagBtn}>
                <Plus size={14} color="#121212" />
                <Text style={styles.addTagBtnText}>Add</Text>
              </Pressable>
            </View>
          ) : null}
          <View style={styles.chipsWrap}>
            {hardSkills.map((s, idx) => (
              <View key={`${s}-${idx}`} style={styles.tagChip}>
                <Text style={styles.tagText}>{s}</Text>
                <Pressable
                  onPress={() => onRemoveHardSkill(s)}
                  hitSlop={8}
                  style={{ minWidth: 28, minHeight: 28, alignItems: 'center', justifyContent: 'center' }}
                  accessibilityLabel={`Remove ${s}`}>
                  <X size={12} color="#2F4F00" />
                </Pressable>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.inputGroup, { marginTop: 18 }]}>
          <Label style={styles.inputLabel}>SOFT SKILLS & LEADERSHIP</Label>
          {!isTailored ? (
            <View style={styles.addTagRow}>
              <TextInput
                style={[styles.input, styles.rowFlexInput]}
                value={newSoftSkill}
                onChangeText={setNewSoftSkill}
                placeholder="e.g. Mentorship, Cross-functional Squads"
                placeholderTextColor="#5A5D54"
                onSubmitEditing={onAddSoftSkill}
              />
              <Pressable onPress={onAddSoftSkill} style={styles.addTagBtn}>
                <Plus size={14} color="#121212" />
                <Text style={styles.addTagBtnText}>Add</Text>
              </Pressable>
            </View>
          ) : null}
          <View style={styles.chipsWrap}>
            {softSkills.map((s, idx) => (
              <View key={`${s}-${idx}`} style={[styles.tagChip, styles.softTagChip]}>
                <Text style={[styles.tagText, styles.softTagText]}>{s}</Text>
                <Pressable
                  onPress={() => onRemoveSoftSkill(s)}
                  hitSlop={8}
                  style={{ minWidth: 28, minHeight: 28, alignItems: 'center', justifyContent: 'center' }}
                  accessibilityLabel={`Remove ${s}`}>
                  <X size={12} color="#5A5D54" />
                </Pressable>
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}
