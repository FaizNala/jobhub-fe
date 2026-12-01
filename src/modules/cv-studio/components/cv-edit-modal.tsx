import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { X, Plus, Check } from 'lucide-react-native';
import { Colors, Radius, Shadows } from '@/constants/theme';
import { Heading, Body, Label, Text, TextInput } from '@/components/atoms/typography';
import { CandidateProfile, UpdateProfileDto } from '../cv.types';

export interface CvEditModalProps {
  visible: boolean;
  profile: CandidateProfile | null;
  onClose: () => void;
  onSave: (dto: UpdateProfileDto) => Promise<void>;
}

export const CvEditModal: React.FC<CvEditModalProps> = ({
  visible,
  profile,
  onClose,
  onSave,
}) => {
  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [headline, setHeadline] = useState(profile?.headline ?? '');
  const [location, setLocation] = useState(profile?.location ?? '');
  const [summary, setSummary] = useState(profile?.summary ?? '');
  const [skills, setSkills] = useState<string[]>(profile?.skills ?? []);
  const [newSkill, setNewSkill] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setHeadline(profile.headline);
      setLocation(profile.location);
      setSummary(profile.summary);
      setSkills(profile.skills);
    }
  }, [profile, visible]);

  const handleAddSkill = () => {
    const trimmed = newSkill.trim();
    if (!trimmed) return;
    if (skills.some(s => s.toLowerCase() === trimmed.toLowerCase())) {
      setNewSkill('');
      return;
    }
    Haptics.selectionAsync();
    setSkills([...skills, trimmed]);
    setNewSkill('');
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    Haptics.selectionAsync();
    setSkills(skills.filter(s => s !== skillToRemove));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSave({
        fullName: fullName.trim(),
        headline: headline.trim(),
        location: location.trim(),
        summary: summary.trim(),
        skills,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onClose();
    } catch {
      // error handled in caller
    } finally {
      setIsSaving(false);
    }
  };

  if (!profile) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close profile modal"
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.sheetContainer}>
          <View style={styles.sheetHeader}>
            <View style={styles.sheetTitleBlock}>
              <Heading style={styles.sheetTitle}>EDIT CANDIDATE DOSSIER</Heading>
              <Body style={styles.sheetSubtitle}>Update your primary career attributes</Body>
            </View>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [styles.closeButton, pressed && { opacity: 0.72 }]}
              accessibilityRole="button"
              accessibilityLabel="Close profile editor">
              <X size={18} color="#121212" />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}>
            {/* Full Name */}
            <View style={styles.inputGroup}>
              <Label style={styles.inputLabel}>FULL NAME</Label>
              <TextInput
                style={styles.input}
                value={fullName}
                onChangeText={setFullName}
                placeholder="Alex Vance"
                placeholderTextColor="#A0A59A"
              />
            </View>

            {/* Headline */}
            <View style={styles.inputGroup}>
              <Label style={styles.inputLabel}>PROFESSIONAL HEADLINE</Label>
              <TextInput
                style={styles.input}
                value={headline}
                onChangeText={setHeadline}
                placeholder="Senior Mobile Engineer & Systems Architect"
                placeholderTextColor="#A0A59A"
              />
            </View>

            {/* Location */}
            <View style={styles.inputGroup}>
              <Label style={styles.inputLabel}>LOCATION</Label>
              <TextInput
                style={styles.input}
                value={location}
                onChangeText={setLocation}
                placeholder="San Francisco, CA"
                placeholderTextColor="#A0A59A"
              />
            </View>

            {/* Summary */}
            <View style={styles.inputGroup}>
              <Label style={styles.inputLabel}>EXECUTIVE SUMMARY</Label>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={summary}
                onChangeText={setSummary}
                multiline
                numberOfLines={3}
                placeholder="Brief summary of your career focus and core technical competencies..."
                placeholderTextColor="#A0A59A"
                textAlignVertical="top"
              />
            </View>

            {/* Skills Inventory */}
            <View style={styles.inputGroup}>
              <Label style={styles.inputLabel}>TECHNICAL SKILLS INVENTORY</Label>
              <View style={styles.addSkillRow}>
                <TextInput
                  style={[styles.input, styles.addSkillInput]}
                  value={newSkill}
                  onChangeText={setNewSkill}
                  placeholder="e.g. Kotlin, SQLite, GraphQL"
                  placeholderTextColor="#A0A59A"
                  onSubmitEditing={handleAddSkill}
                  returnKeyType="done"
                />
                <Pressable
                  onPress={handleAddSkill}
                  style={({ pressed }) => [styles.addSkillButton, pressed && { opacity: 0.78 }]}
                  accessibilityRole="button"
                  accessibilityLabel="Add skill tag">
                  <Plus size={16} color="#121212" />
                  <Text style={styles.addSkillText}>ADD</Text>
                </Pressable>
              </View>

              <View style={styles.skillsTagWrap}>
                {skills.map(s => (
                  <View key={s} style={styles.skillTag}>
                    <Text style={styles.skillTagText}>{s}</Text>
                    <Pressable
                      onPress={() => handleRemoveSkill(s)}
                      hitSlop={10}
                      style={({ pressed }) => [styles.skillRemoveButton, pressed && { opacity: 0.65 }]}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove skill ${s}`}>
                      <X size={12} color="#5A5D54" />
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          </ScrollView>

          {/* Action Footer */}
          <View style={styles.sheetFooter}>
            <Pressable
              onPress={handleSave}
              disabled={isSaving}
              style={({ pressed }) => [styles.saveButton, pressed && !isSaving && { opacity: 0.85 }]}
              accessibilityRole="button"
              accessibilityState={{ busy: isSaving, disabled: isSaving }}
              accessibilityLabel="Save dossier changes">
              {isSaving ? (
                <ActivityIndicator size="small" color="#121212" />
              ) : (
                <>
                  <Check size={16} color="#121212" />
                  <Text style={styles.saveButtonText}>SAVE DOSSIER</Text>
                </>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(18, 18, 18, 0.45)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    maxHeight: '85%',
    borderWidth: 1,
    borderColor: '#E8ECDF',
    boxShadow: Shadows.sheet,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F4F6F0',
  },
  sheetTitleBlock: {
    gap: 2,
  },
  sheetTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: 0.5,
  },
  sheetSubtitle: {
    fontSize: 12,
    color: '#5A5D54',
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F4F6F0',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  scrollBody: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 16,
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5A5D54',
    letterSpacing: 0.5,
  },
  input: {
    minHeight: 44,
    backgroundColor: '#F9FAF7',
    borderWidth: 1.5,
    borderColor: Colors.light.borderStrong,
    borderRadius: Radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
    color: '#121212',
  },
  textArea: {
    minHeight: 80,
  },
  addSkillRow: {
    flexDirection: 'row',
    gap: 8,
  },
  addSkillInput: {
    flex: 1,
  },
  addSkillButton: {
    minHeight: 44,
    backgroundColor: '#B8F23E',
    paddingHorizontal: 14,
    borderRadius: Radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addSkillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#121212',
  },
  skillsTagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  skillTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EFFCD3',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#B8F23E',
  },
  skillTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#2F4F00',
  },
  skillRemoveButton: {
    padding: 2,
  },
  sheetFooter: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
    borderTopWidth: 1,
    borderTopColor: '#F4F6F0',
  },
  saveButton: {
    backgroundColor: '#B8F23E',
    paddingVertical: 14,
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveButtonText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: 0.5,
  },
});
