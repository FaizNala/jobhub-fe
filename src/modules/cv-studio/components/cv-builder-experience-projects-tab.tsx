import React from 'react';
import { Pressable, View } from 'react-native';
import { Briefcase, ChevronLeft, Pencil, Plus, Trash2, X } from 'lucide-react-native';
import { Body, Heading, Label, Text, TextInput } from '@/components/atoms/typography';
import type { ProjectItem, WorkExperience } from '../cv.types';
import { cvBuilderStyles as styles } from './cv-builder-modal.styles';

interface ExperienceTabProps {
  isEditing: boolean;
  editingId?: string;
  experiences: WorkExperience[];
  expRole: string;
  setExpRole: (value: string) => void;
  expCompany: string;
  setExpCompany: (value: string) => void;
  expPeriod: string;
  setExpPeriod: (value: string) => void;
  expLocation: string;
  setExpLocation: (value: string) => void;
  expBullets: string[];
  newBulletText: string;
  setNewBulletText: (value: string) => void;
  onCancelEditor: () => void;
  onStartAdd: () => void;
  onStartEdit: (item: WorkExperience) => void;
  onRemove: (id: string) => void;
  onAddBullet: () => void;
  onRemoveBullet: (index: number) => void;
}

export function ExperienceTab({
  isEditing,
  editingId,
  experiences,
  expRole,
  setExpRole,
  expCompany,
  setExpCompany,
  expPeriod,
  setExpPeriod,
  expLocation,
  setExpLocation,
  expBullets,
  newBulletText,
  setNewBulletText,
  onCancelEditor,
  onStartAdd,
  onStartEdit,
  onRemove,
  onAddBullet,
  onRemoveBullet,
}: ExperienceTabProps) {
  return (
    <View style={styles.tabContent}>
      {isEditing ? (
        <View style={styles.editorBox}>
          <View style={styles.editorHeader}>
            <Heading style={styles.editorTitle}>
              {editingId ? 'Edit Work Experience' : 'Add Work Experience'}
            </Heading>
            <Pressable
              onPress={onCancelEditor}
              style={styles.cancelEditorBtn}
              accessibilityRole="button"
              accessibilityLabel="Back to list">
              <ChevronLeft size={14} color="#121212" />
              <Text style={styles.cancelEditorBtnText}>List</Text>
            </Pressable>
          </View>

          <View style={styles.inputGroup}>
            <Label style={styles.inputLabel}>JOB TITLE / ROLE</Label>
            <TextInput
              style={styles.input}
              value={expRole}
              onChangeText={setExpRole}
              placeholder="e.g. Staff Mobile Architect"
              placeholderTextColor="#5A5D54"
            />
          </View>

          <View style={styles.inputGroup}>
            <Label style={styles.inputLabel}>COMPANY OR ORGANIZATION</Label>
            <TextInput
              style={styles.input}
              value={expCompany}
              onChangeText={setExpCompany}
              placeholder="e.g. Stripe"
              placeholderTextColor="#5A5D54"
            />
          </View>

          <View style={styles.rowInputs}>
            <View style={[styles.inputGroup, styles.flexInput]}>
              <Label style={styles.inputLabel} numberOfLines={1}>
                EMPLOYMENT PERIOD
              </Label>
              <TextInput
                style={styles.input}
                value={expPeriod}
                onChangeText={setExpPeriod}
                placeholder="e.g. 2022 - Present"
                placeholderTextColor="#5A5D54"
              />
            </View>
            <View style={[styles.inputGroup, styles.flexInput]}>
              <Label style={styles.inputLabel} numberOfLines={1}>
                LOCATION & MODE
              </Label>
              <TextInput
                style={styles.input}
                value={expLocation}
                onChangeText={setExpLocation}
                placeholder="e.g. San Francisco, CA (Remote)"
                placeholderTextColor="#5A5D54"
              />
            </View>
          </View>

          <View style={[styles.inputGroup, { marginTop: 8 }]}>
            <View style={styles.labelCountRow}>
              <Label style={styles.inputLabel}>IMPACT HIGHLIGHTS (GOOGLE XYZ)</Label>
              <Text style={styles.charCount}>{expBullets.length} bullets added</Text>
            </View>
            <Body style={styles.fieldHint}>
              Format: Accomplished [X] measured by [Y] by doing [Z].
            </Body>

            {expBullets.map((b, idx) => (
              <View key={idx} style={styles.bulletRow}>
                <Text style={styles.bulletPointDot}>•</Text>
                <Text style={styles.bulletRowText}>{b}</Text>
                <Pressable
                  onPress={() => onRemoveBullet(idx)}
                  style={styles.removeBulletBtn}
                  accessibilityLabel={`Delete bullet ${idx + 1}`}>
                  <X size={14} color="#5A5D54" />
                </Pressable>
              </View>
            ))}

            <View style={styles.addBulletInputRow}>
              <TextInput
                style={[styles.input, { minHeight: 60 }]}
                value={newBulletText}
                onChangeText={setNewBulletText}
                placeholder="e.g. Decreased app cold-start latency by 42% across 3M MAU by rearchitecting Hermes bundle initialization..."
                placeholderTextColor="#5A5D54"
                multiline
              />
              <Pressable onPress={onAddBullet} style={styles.addBulletBtn}>
                <Plus size={14} color="#121212" />
                <Text style={styles.addBulletBtnText}>Add Bullet</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.listViewContainer}>
          <View style={styles.listHeaderRow}>
            <View>
              <Heading style={styles.listSectionTitle}>Work Experience</Heading>
              <Body style={styles.listSectionSubtitle}>
                {experiences.length} career positions documented
              </Body>
            </View>
            <Pressable
              onPress={onStartAdd}
              style={styles.addTagBtn}
              accessibilityRole="button"
              accessibilityLabel="Add Work Experience">
              <Plus size={14} color="#121212" />
              <Text style={styles.addTagBtnText}>Add</Text>
            </Pressable>
          </View>

          {experiences.length === 0 ? (
            <View style={styles.emptyStateCard}>
              <Briefcase size={28} color="#5A5D54" />
              <Heading style={styles.emptyStateTitle}>No work experience added yet</Heading>
              <Body style={styles.emptyStateText}>
                Add your employment history with quantified achievements in Google XYZ format.
              </Body>
              <Pressable onPress={onStartAdd} style={styles.emptyStateBtn}>
                <Plus size={14} color="#FFFFFF" />
                <Text style={styles.emptyStateBtnText}>Add First Experience</Text>
              </Pressable>
            </View>
          ) : (
            experiences.map((e, idx) => (
              <View key={`${e.id || 'exp'}-${idx}`} style={styles.cardItem}>
                <View style={styles.cardItemHeadingGroup}>
                  <Heading style={styles.cardItemRole}>{e.role}</Heading>
                  <View style={styles.cardItemMetaRow}>
                    <Text style={styles.cardItemCompany}>{e.company}</Text>
                    <Text style={styles.metaDot}>•</Text>
                    <Text style={styles.cardItemPeriod}>{e.period}</Text>
                    {e.location ? (
                      <>
                        <Text style={styles.metaDot}>•</Text>
                        <Text style={styles.cardItemLocation}>{e.location}</Text>
                      </>
                    ) : null}
                  </View>
                </View>

                {e.highlights && e.highlights.length > 0 ? (
                  <View style={styles.cardBulletsContainer}>
                    {e.highlights.map((h, i) => (
                      <View key={i} style={styles.cardBulletRow}>
                        <Text style={styles.cardBulletDot}>•</Text>
                        <Text style={styles.cardBulletText}>{h}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                <View style={styles.cardActionsRow}>
                  <Pressable
                    onPress={() => onStartEdit(e)}
                    style={styles.cardEditLongBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${e.role} at ${e.company}`}>
                    <Pencil size={13} color="#121212" />
                    <Text style={styles.cardEditLongText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => onRemove(e.id)}
                    style={styles.cardDeleteCompactBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${e.role} at ${e.company}`}>
                    <Trash2 size={14} color="#991B1B" />
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </View>
      )}
    </View>
  );
}

interface ProjectsTabProps {
  isEditing: boolean;
  editingId?: string;
  projects: ProjectItem[];
  projName: string;
  setProjName: (value: string) => void;
  projRole: string;
  setProjRole: (value: string) => void;
  projPeriod: string;
  setProjPeriod: (value: string) => void;
  projStack: string[];
  newStackTag: string;
  setNewStackTag: (value: string) => void;
  projBullets: string[];
  newProjBulletText: string;
  setNewProjBulletText: (value: string) => void;
  onCancelEditor: () => void;
  onStartAdd: () => void;
  onStartEdit: (item: ProjectItem) => void;
  onRemove: (id: string) => void;
  onAddStack: () => void;
  onRemoveStack: (tag: string) => void;
  onAddBullet: () => void;
  onRemoveBullet: (index: number) => void;
}

export function ProjectsTab({
  isEditing,
  editingId,
  projects,
  projName,
  setProjName,
  projRole,
  setProjRole,
  projPeriod,
  setProjPeriod,
  projStack,
  newStackTag,
  setNewStackTag,
  projBullets,
  newProjBulletText,
  setNewProjBulletText,
  onCancelEditor,
  onStartAdd,
  onStartEdit,
  onRemove,
  onAddStack,
  onRemoveStack,
  onAddBullet,
  onRemoveBullet,
}: ProjectsTabProps) {
  return (
    <View style={styles.tabContent}>
      {isEditing ? (
        <View style={styles.editorBox}>
          <View style={styles.editorHeader}>
            <Heading style={styles.editorTitle}>
              {editingId ? 'Edit Project' : 'Add Project'}
            </Heading>
            <Pressable
              onPress={onCancelEditor}
              style={styles.cancelEditorBtn}
              accessibilityRole="button"
              accessibilityLabel="Back to list">
              <ChevronLeft size={14} color="#121212" />
              <Text style={styles.cancelEditorBtnText}>List</Text>
            </Pressable>
          </View>

          <View style={styles.inputGroup}>
            <Label style={styles.inputLabel}>PROJECT NAME</Label>
            <TextInput
              style={styles.input}
              value={projName}
              onChangeText={setProjName}
              placeholder="e.g. React Native TurboEngine"
              placeholderTextColor="#5A5D54"
            />
          </View>

          <View style={styles.inputGroup}>
            <Label style={styles.inputLabel}>YOUR ROLE / CONTRIBUTION</Label>
            <TextInput
              style={styles.input}
              value={projRole}
              onChangeText={setProjRole}
              placeholder="e.g. Creator & Core Contributor"
              placeholderTextColor="#5A5D54"
            />
          </View>

          <View style={styles.inputGroup}>
            <Label style={styles.inputLabel}>TIMELINE / YEAR</Label>
            <TextInput
              style={styles.input}
              value={projPeriod}
              onChangeText={setProjPeriod}
              placeholder="e.g. 2024"
              placeholderTextColor="#5A5D54"
            />
          </View>

          <View style={[styles.inputGroup, { marginTop: 6 }]}>
            <Label style={styles.inputLabel}>TOOLS, STACK OR METHODS (OPTIONAL)</Label>
            <View style={styles.addTagRow}>
              <TextInput
                style={[styles.input, styles.rowFlexInput]}
                value={newStackTag}
                onChangeText={setNewStackTag}
                placeholder="e.g. Figma, Excel, React Native, SQL"
                placeholderTextColor="#5A5D54"
                onSubmitEditing={onAddStack}
              />
              <Pressable onPress={onAddStack} style={styles.addTagBtn}>
                <Plus size={14} color="#121212" />
                <Text style={styles.addTagBtnText}>Add</Text>
              </Pressable>
            </View>
            <View style={styles.chipsWrap}>
              {projStack.map(s => (
                <View key={s} style={styles.tagChip}>
                  <Text style={styles.tagText}>{s}</Text>
                  <Pressable onPress={() => onRemoveStack(s)} accessibilityLabel={`Remove tag ${s}`}>
                    <X size={12} color="#2F4F00" />
                  </Pressable>
                </View>
              ))}
            </View>
          </View>

          <View style={[styles.inputGroup, { marginTop: 8 }]}>
            <View style={styles.labelCountRow}>
              <Label style={styles.inputLabel}>PROJECT HIGHLIGHTS (GOOGLE XYZ)</Label>
              <Text style={styles.charCount}>{projBullets.length} bullets added</Text>
            </View>
            <Body style={styles.fieldHint}>
              Format: Accomplished [X] measured by [Y] by doing [Z].
            </Body>

            {projBullets.map((b, idx) => (
              <View key={idx} style={styles.bulletRow}>
                <Text style={styles.bulletPointDot}>•</Text>
                <Text style={styles.bulletRowText}>{b}</Text>
                <Pressable
                  onPress={() => onRemoveBullet(idx)}
                  style={styles.removeBulletBtn}
                  accessibilityLabel={`Delete project bullet ${idx + 1}`}>
                  <X size={14} color="#5A5D54" />
                </Pressable>
              </View>
            ))}

            <View style={styles.addBulletInputRow}>
              <TextInput
                style={[styles.input, { minHeight: 60 }]}
                value={newProjBulletText}
                onChangeText={setNewProjBulletText}
                placeholder="e.g. Achieved 12,000+ GitHub stars and adoption by 3 YC-backed production apps by designing a zero-copy Hermes bridge..."
                placeholderTextColor="#5A5D54"
                multiline
              />
              <Pressable onPress={onAddBullet} style={styles.addBulletBtn}>
                <Plus size={14} color="#121212" />
                <Text style={styles.addBulletBtnText}>Add Bullet</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.listViewContainer}>
          <View style={styles.listHeaderRow}>
            <View>
              <Heading style={styles.listSectionTitle}>Featured Projects</Heading>
              <Body style={styles.listSectionSubtitle}>
                {projects.length} engineering projects showcased
              </Body>
            </View>
            <Pressable
              onPress={onStartAdd}
              style={styles.addTagBtn}
              accessibilityRole="button"
              accessibilityLabel="Add Featured Project">
              <Plus size={14} color="#121212" />
              <Text style={styles.addTagBtnText}>Add</Text>
            </Pressable>
          </View>

          {projects.length === 0 ? (
            <View style={styles.emptyStateCard}>
              <Briefcase size={28} color="#5A5D54" />
              <Heading style={styles.emptyStateTitle}>No projects added yet</Heading>
              <Body style={styles.emptyStateText}>
                Showcase open source libraries, system architectures, and core contributions.
              </Body>
              <Pressable onPress={onStartAdd} style={styles.emptyStateBtn}>
                <Plus size={14} color="#FFFFFF" />
                <Text style={styles.emptyStateBtnText}>Add First Project</Text>
              </Pressable>
            </View>
          ) : (
            projects.map((p, idx) => (
              <View key={`${p.id || 'proj'}-${idx}`} style={styles.cardItem}>
                <View style={styles.cardItemHeadingGroup}>
                  <Heading style={styles.cardItemRole}>{p.name}</Heading>
                  <View style={styles.cardItemMetaRow}>
                    <Text style={styles.cardItemCompany}>{p.role}</Text>
                    <Text style={styles.metaDot}>•</Text>
                    <Text style={styles.cardItemPeriod}>{p.period}</Text>
                    {p.url ? (
                      <>
                        <Text style={styles.metaDot}>•</Text>
                        <Text style={styles.cardItemLocation}>{p.url}</Text>
                      </>
                    ) : null}
                  </View>
                </View>

                {p.techStack && p.techStack.length > 0 ? (
                  <View style={styles.chipsWrap}>
                    {p.techStack.map(s => (
                      <View key={s} style={styles.staticChip}>
                        <Text style={styles.staticChipText}>{s}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {p.highlights && p.highlights.length > 0 ? (
                  <View style={styles.cardBulletsContainer}>
                    {p.highlights.map((h, i) => (
                      <View key={i} style={styles.cardBulletRow}>
                        <Text style={styles.cardBulletDot}>•</Text>
                        <Text style={styles.cardBulletText}>{h}</Text>
                      </View>
                    ))}
                  </View>
                ) : p.overview ? (
                  <Body style={styles.itemOverviewText}>{p.overview}</Body>
                ) : null}

                <View style={styles.cardActionsRow}>
                  <Pressable
                    onPress={() => onStartEdit(p)}
                    style={styles.cardEditLongBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${p.name}`}>
                    <Pencil size={13} color="#121212" />
                    <Text style={styles.cardEditLongText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => onRemove(p.id)}
                    style={styles.cardDeleteCompactBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${p.name}`}>
                    <Trash2 size={14} color="#991B1B" />
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </View>
      )}
    </View>
  );
}
