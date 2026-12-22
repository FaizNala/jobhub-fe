import React from 'react';
import { Pressable, View } from 'react-native';
import { Award, ChevronLeft, GraduationCap, Pencil, Plus, Trash2, Users2, X } from 'lucide-react-native';
import { Body, Heading, Label, Text, TextInput } from '@/components/atoms/typography';
import type { CertificationItem, Education, OrganizationItem } from '../cv.types';
import { cvBuilderStyles as styles } from './cv-builder-modal.styles';

interface EducationTabProps {
  isEditing: boolean;
  editingId?: string;
  education: Education[];
  eduDegree: string;
  setEduDegree: (value: string) => void;
  eduSchool: string;
  setEduSchool: (value: string) => void;
  eduField: string;
  setEduField: (value: string) => void;
  eduYear: string;
  setEduYear: (value: string) => void;
  eduGpa: string;
  setEduGpa: (value: string) => void;
  eduBullets: string[];
  newEduBulletText: string;
  setNewEduBulletText: (value: string) => void;
  onCancelEditor: () => void;
  onStartAdd: () => void;
  onStartEdit: (item: Education) => void;
  onRemove: (id: string) => void;
  onAddBullet: () => void;
  onRemoveBullet: (index: number) => void;
}

export function EducationTab({
  isEditing,
  editingId,
  education,
  eduDegree,
  setEduDegree,
  eduSchool,
  setEduSchool,
  eduField,
  setEduField,
  eduYear,
  setEduYear,
  eduGpa,
  setEduGpa,
  eduBullets,
  newEduBulletText,
  setNewEduBulletText,
  onCancelEditor,
  onStartAdd,
  onStartEdit,
  onRemove,
  onAddBullet,
  onRemoveBullet,
}: EducationTabProps) {
  return (
    <View style={styles.tabContent}>
      {isEditing ? (
        <View style={styles.editorBox}>
          <View style={styles.editorHeader}>
            <Heading style={styles.editorTitle}>
              {editingId ? 'Edit Education' : 'Add Education'}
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
            <Label style={styles.inputLabel}>DEGREE LEVEL</Label>
            <TextInput
              style={styles.input}
              value={eduDegree}
              onChangeText={setEduDegree}
              placeholder="e.g. Bachelor of Science"
              placeholderTextColor="#5A5D54"
            />
          </View>

          <View style={styles.inputGroup}>
            <Label style={styles.inputLabel}>UNIVERSITY / INSTITUTION</Label>
            <TextInput
              style={styles.input}
              value={eduSchool}
              onChangeText={setEduSchool}
              placeholder="e.g. University of California, Berkeley"
              placeholderTextColor="#5A5D54"
            />
          </View>

          <View style={styles.inputGroup}>
            <Label style={styles.inputLabel}>FIELD OF STUDY / MAJOR</Label>
            <TextInput
              style={styles.input}
              value={eduField}
              onChangeText={setEduField}
              placeholder="e.g. Computer Science & Software Engineering"
              placeholderTextColor="#5A5D54"
            />
          </View>

          <View style={styles.rowInputs}>
            <View style={[styles.inputGroup, styles.flexInput]}>
              <Label style={styles.inputLabel} numberOfLines={1}>
                GRADUATION YEAR
              </Label>
              <TextInput
                style={styles.input}
                value={eduYear}
                onChangeText={setEduYear}
                placeholder="e.g. 2021"
                placeholderTextColor="#5A5D54"
              />
            </View>
            <View style={[styles.inputGroup, styles.flexInput]}>
              <Label style={styles.inputLabel} numberOfLines={1}>
                GPA / HONORS
              </Label>
              <TextInput
                style={styles.input}
                value={eduGpa}
                onChangeText={setEduGpa}
                placeholder="e.g. 3.85 / 4.0"
                placeholderTextColor="#5A5D54"
              />
            </View>
          </View>

          <View style={[styles.inputGroup, { marginTop: 8 }]}>
            <View style={styles.labelCountRow}>
              <Label style={styles.inputLabel}>ACADEMIC HONORS & HIGHLIGHTS</Label>
              <Text style={styles.charCount}>{eduBullets.length} bullets added</Text>
            </View>
            <Body style={styles.fieldHint}>
              e.g. Dean&apos;s Honor List, Capstone Thesis, Research Fellow, or relevant coursework.
            </Body>

            {eduBullets.map((b, idx) => (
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
                value={newEduBulletText}
                onChangeText={setNewEduBulletText}
                placeholder="e.g. Dean's Honor List (Top 5% of class) across all 8 academic semesters..."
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
              <Heading style={styles.listSectionTitle}>Formal Education</Heading>
              <Body style={styles.listSectionSubtitle}>
                {education.length} academic degrees documented
              </Body>
            </View>
            <Pressable
              onPress={onStartAdd}
              style={styles.addTagBtn}
              accessibilityRole="button"
              accessibilityLabel="Add Formal Education">
              <Plus size={14} color="#121212" />
              <Text style={styles.addTagBtnText}>Add</Text>
            </Pressable>
          </View>

          {education.length === 0 ? (
            <View style={styles.emptyStateCard}>
              <GraduationCap size={28} color="#5A5D54" />
              <Heading style={styles.emptyStateTitle}>No education listed yet</Heading>
              <Body style={styles.emptyStateText}>
                Add your university degrees, coursework, or academic credentials.
              </Body>
              <Pressable onPress={onStartAdd} style={styles.emptyStateBtn}>
                <Plus size={14} color="#FFFFFF" />
                <Text style={styles.emptyStateBtnText}>Add First Degree</Text>
              </Pressable>
            </View>
          ) : (
            education.map((ed, idx) => (
              <View key={`${ed.id || 'edu'}-${idx}`} style={styles.cardItem}>
                <View style={styles.cardItemHeadingGroup}>
                  <Heading style={styles.cardItemRole}>
                    {ed.degree} {ed.field ? `in ${ed.field}` : ''}
                  </Heading>
                  <View style={styles.cardItemMetaRow}>
                    <Text style={styles.cardItemCompany}>{ed.school}</Text>
                    <Text style={styles.metaDot}>•</Text>
                    <Text style={styles.cardItemPeriod}>{ed.year}</Text>
                    {ed.gpa ? (
                      <>
                        <Text style={styles.metaDot}>•</Text>
                        <Text style={styles.cardItemLocation}>{ed.gpa}</Text>
                      </>
                    ) : null}
                  </View>
                </View>

                {ed.highlights && ed.highlights.length > 0 ? (
                  <View style={styles.cardBulletsContainer}>
                    {ed.highlights.map((h, i) => (
                      <View key={i} style={styles.cardBulletRow}>
                        <Text style={styles.cardBulletDot}>•</Text>
                        <Text style={styles.cardBulletText}>{h}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                <View style={styles.cardActionsRow}>
                  <Pressable
                    onPress={() => onStartEdit(ed)}
                    style={styles.cardEditLongBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${ed.degree}`}>
                    <Pencil size={13} color="#121212" />
                    <Text style={styles.cardEditLongText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => onRemove(ed.id)}
                    style={styles.cardDeleteCompactBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${ed.degree}`}>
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

interface OrganizationsTabProps {
  isEditing: boolean;
  editingId?: string;
  organizations: OrganizationItem[];
  orgName: string;
  setOrgName: (value: string) => void;
  orgRole: string;
  setOrgRole: (value: string) => void;
  orgPeriod: string;
  setOrgPeriod: (value: string) => void;
  orgDesc: string;
  setOrgDesc: (value: string) => void;
  orgBullets: string[];
  newOrgBulletText: string;
  setNewOrgBulletText: (value: string) => void;
  onCancelEditor: () => void;
  onStartAdd: () => void;
  onStartEdit: (item: OrganizationItem) => void;
  onRemove: (id: string) => void;
  onAddBullet: () => void;
  onRemoveBullet: (index: number) => void;
}

export function OrganizationsTab({
  isEditing,
  editingId,
  organizations,
  orgName,
  setOrgName,
  orgRole,
  setOrgRole,
  orgPeriod,
  setOrgPeriod,
  orgDesc,
  setOrgDesc,
  orgBullets,
  newOrgBulletText,
  setNewOrgBulletText,
  onCancelEditor,
  onStartAdd,
  onStartEdit,
  onRemove,
  onAddBullet,
  onRemoveBullet,
}: OrganizationsTabProps) {
  return (
    <View style={styles.tabContent}>
      {isEditing ? (
        <View style={styles.editorBox}>
          <View style={styles.editorHeader}>
            <Heading style={styles.editorTitle}>
              {editingId ? 'Edit Leadership & Org' : 'Add Leadership & Org'}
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
            <Label style={styles.inputLabel}>ORGANIZATION / INITIATIVE</Label>
            <TextInput
              style={styles.input}
              value={orgName}
              onChangeText={setOrgName}
              placeholder="e.g. React Native Indonesia Community"
              placeholderTextColor="#5A5D54"
            />
          </View>

          <View style={styles.inputGroup}>
            <Label style={styles.inputLabel}>ROLE / LEADERSHIP POSITION</Label>
            <TextInput
              style={styles.input}
              value={orgRole}
              onChangeText={setOrgRole}
              placeholder="e.g. Chapter Lead & Conference Speaker"
              placeholderTextColor="#5A5D54"
            />
          </View>

          <View style={styles.inputGroup}>
            <Label style={styles.inputLabel}>TENURE / PERIOD</Label>
            <TextInput
              style={styles.input}
              value={orgPeriod}
              onChangeText={setOrgPeriod}
              placeholder="e.g. 2023 - Present"
              placeholderTextColor="#5A5D54"
            />
          </View>

          <View style={[styles.inputGroup, { marginTop: 8 }]}>
            <View style={styles.labelCountRow}>
              <Label style={styles.inputLabel}>LEADERSHIP & INITIATIVE BULLETS</Label>
              <Text style={styles.charCount}>{orgBullets.length} bullets added</Text>
            </View>
            <Body style={styles.fieldHint}>
              Describe key responsibilities, community size, events organized, or mentoring.
            </Body>

            {orgBullets.map((b, idx) => (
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
                value={newOrgBulletText}
                onChangeText={setNewOrgBulletText}
                placeholder="e.g. Hosted 6 technical panel sessions on React Native Architecture with 400+ mobile devs..."
                placeholderTextColor="#5A5D54"
                multiline
              />
              <Pressable onPress={onAddBullet} style={styles.addBulletBtn}>
                <Plus size={14} color="#121212" />
                <Text style={styles.addBulletBtnText}>Add Bullet</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Label style={styles.inputLabel}>COMMUNITY OVERVIEW (OPTIONAL)</Label>
            <TextInput
              style={[styles.input, { minHeight: 45 }]}
              value={orgDesc}
              onChangeText={setOrgDesc}
              placeholder="Brief one-line summary of the community..."
              placeholderTextColor="#5A5D54"
            />
          </View>
        </View>
      ) : (
        <View style={styles.listViewContainer}>
          <View style={styles.listHeaderRow}>
            <View>
              <Heading style={styles.listSectionTitle}>Leadership & Community</Heading>
              <Body style={styles.listSectionSubtitle}>
                {organizations.length} activities documented
              </Body>
            </View>
            <Pressable
              onPress={onStartAdd}
              style={styles.addTagBtn}
              accessibilityRole="button"
              accessibilityLabel="Add Leadership & Community">
              <Plus size={14} color="#121212" />
              <Text style={styles.addTagBtnText}>Add</Text>
            </Pressable>
          </View>

          {organizations.length === 0 ? (
            <View style={styles.emptyStateCard}>
              <Users2 size={28} color="#5A5D54" />
              <Heading style={styles.emptyStateTitle}>No community leadership added</Heading>
              <Body style={styles.emptyStateText}>
                Document open source leadership, meetup coordination, or tech advisory roles.
              </Body>
              <Pressable onPress={onStartAdd} style={styles.emptyStateBtn}>
                <Plus size={14} color="#FFFFFF" />
                <Text style={styles.emptyStateBtnText}>Add Leadership Role</Text>
              </Pressable>
            </View>
          ) : (
            organizations.map((o, idx) => (
              <View key={`${o.id || 'org'}-${idx}`} style={styles.cardItem}>
                <View style={styles.cardItemHeadingGroup}>
                  <Heading style={styles.cardItemRole}>{o.role}</Heading>
                  <View style={styles.cardItemMetaRow}>
                    <Text style={styles.cardItemCompany}>{o.organization}</Text>
                    <Text style={styles.metaDot}>•</Text>
                    <Text style={styles.cardItemPeriod}>{o.period}</Text>
                  </View>
                </View>

                {o.highlights && o.highlights.length > 0 ? (
                  <View style={styles.cardBulletsContainer}>
                    {o.highlights.map((h, i) => (
                      <View key={i} style={styles.cardBulletRow}>
                        <Text style={styles.cardBulletDot}>•</Text>
                        <Text style={styles.cardBulletText}>{h}</Text>
                      </View>
                    ))}
                  </View>
                ) : o.description ? (
                  <Body style={styles.itemOverviewText}>{o.description}</Body>
                ) : null}

                <View style={styles.cardActionsRow}>
                  <Pressable
                    onPress={() => onStartEdit(o)}
                    style={styles.cardEditLongBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${o.role}`}>
                    <Pencil size={13} color="#121212" />
                    <Text style={styles.cardEditLongText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => onRemove(o.id)}
                    style={styles.cardDeleteCompactBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${o.role}`}>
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

interface CertificationsTabProps {
  isEditing: boolean;
  editingId?: string;
  certifications: CertificationItem[];
  certName: string;
  setCertName: (value: string) => void;
  certIssuer: string;
  setCertIssuer: (value: string) => void;
  certDate: string;
  setCertDate: (value: string) => void;
  certUrl: string;
  setCertUrl: (value: string) => void;
  onCancelEditor: () => void;
  onStartAdd: () => void;
  onStartEdit: (item: CertificationItem) => void;
  onRemove: (id: string) => void;
}

export function CertificationsTab({
  isEditing,
  editingId,
  certifications,
  certName,
  setCertName,
  certIssuer,
  setCertIssuer,
  certDate,
  setCertDate,
  certUrl,
  setCertUrl,
  onCancelEditor,
  onStartAdd,
  onStartEdit,
  onRemove,
}: CertificationsTabProps) {
  return (
    <View style={styles.tabContent}>
      {isEditing ? (
        <View style={styles.editorBox}>
          <View style={styles.editorHeader}>
            <Heading style={styles.editorTitle}>
              {editingId ? 'Edit Certification' : 'Add Certification'}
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
            <Label style={styles.inputLabel}>CERTIFICATION NAME</Label>
            <TextInput
              style={styles.input}
              value={certName}
              onChangeText={setCertName}
              placeholder="e.g. AWS Certified Solutions Architect - Professional"
              placeholderTextColor="#5A5D54"
            />
          </View>

          <View style={styles.inputGroup}>
            <Label style={styles.inputLabel}>ISSUING AUTHORITY</Label>
            <TextInput
              style={styles.input}
              value={certIssuer}
              onChangeText={setCertIssuer}
              placeholder="e.g. Amazon Web Services"
              placeholderTextColor="#5A5D54"
            />
          </View>

          <View style={styles.rowInputs}>
            <View style={[styles.inputGroup, styles.flexInput]}>
              <Label style={styles.inputLabel} numberOfLines={1}>
                ISSUE YEAR / DATE
              </Label>
              <TextInput
                style={styles.input}
                value={certDate}
                onChangeText={setCertDate}
                placeholder="e.g. 2024"
                placeholderTextColor="#5A5D54"
              />
            </View>
            <View style={[styles.inputGroup, styles.flexInput]}>
              <Label style={styles.inputLabel} numberOfLines={1}>
                CREDENTIAL URL
              </Label>
              <TextInput
                style={styles.input}
                value={certUrl}
                onChangeText={setCertUrl}
                autoCapitalize="none"
                placeholder="e.g. credly.com/earner/..."
                placeholderTextColor="#5A5D54"
              />
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.listViewContainer}>
          <View style={styles.listHeaderRow}>
            <View>
              <Heading style={styles.listSectionTitle}>Certifications & Credentials</Heading>
              <Body style={styles.listSectionSubtitle}>
                {certifications.length} verified credentials
              </Body>
            </View>
            <Pressable
              onPress={onStartAdd}
              style={styles.addTagBtn}
              accessibilityRole="button"
              accessibilityLabel="Add Certification">
              <Plus size={14} color="#121212" />
              <Text style={styles.addTagBtnText}>Add</Text>
            </Pressable>
          </View>

          {certifications.length === 0 ? (
            <View style={styles.emptyStateCard}>
              <Award size={28} color="#5A5D54" />
              <Heading style={styles.emptyStateTitle}>No certifications added yet</Heading>
              <Body style={styles.emptyStateText}>
                Add verified industry certifications, cloud licenses, or specialized credentials.
              </Body>
              <Pressable onPress={onStartAdd} style={styles.emptyStateBtn}>
                <Plus size={14} color="#FFFFFF" />
                <Text style={styles.emptyStateBtnText}>Add First Certificate</Text>
              </Pressable>
            </View>
          ) : (
            certifications.map((c, idx) => (
              <View key={`${c.id || 'cert'}-${idx}`} style={styles.cardItem}>
                <View style={styles.cardItemHeadingGroup}>
                  <Heading style={styles.cardItemRole}>{c.name}</Heading>
                  <View style={styles.cardItemMetaRow}>
                    <Text style={styles.cardItemCompany}>{c.issuer}</Text>
                    <Text style={styles.metaDot}>•</Text>
                    <Text style={styles.cardItemPeriod}>{c.issueDate}</Text>
                    {c.credentialUrl ? (
                      <>
                        <Text style={styles.metaDot}>•</Text>
                        <Text style={styles.cardItemLocation}>{c.credentialUrl}</Text>
                      </>
                    ) : null}
                  </View>
                </View>

                <View style={styles.cardActionsRow}>
                  <Pressable
                    onPress={() => onStartEdit(c)}
                    style={styles.cardEditLongBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${c.name}`}>
                    <Pencil size={13} color="#121212" />
                    <Text style={styles.cardEditLongText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => onRemove(c.id)}
                    style={styles.cardDeleteCompactBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${c.name}`}>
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
