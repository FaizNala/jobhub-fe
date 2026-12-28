import React, { useEffect } from 'react';
import { Modal, Platform, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';
import { Colors } from '@/constants/theme';
import { AdaptiveModal } from '@/components/organisms/adaptive-modal';
import { useResponsive } from '@/hooks/use-responsive';
import { useVacancyDetailsRefresh } from '../use-vacancy-details-refresh';
import { Job } from '../vacancies.types';
import { JobDetailContent } from './job-detail-content';

interface JobDetailModalProps {
  job: Job | null;
  visible: boolean;
  showMatchedCvTitle?: boolean;
  onClose: () => void;
  onOpenTracker?: (pipelineItemId: string) => void;
}

export function JobDetailModal({
  job,
  visible,
  showMatchedCvTitle = false,
  onClose,
  onOpenTracker,
}: JobDetailModalProps) {
  const reducedMotion = useReducedMotion();
  const { isDesktop } = useResponsive();
  const { job: displayJob, isLoadingDetails } = useVacancyDetailsRefresh(
    job,
    visible,
  );

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || isDesktop) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isDesktop, onClose, visible]);

  if (!displayJob) return null;

  if (isDesktop) {
    return (
      <AdaptiveModal
        visible={visible}
        onClose={onClose}
        desktopMode="drawer"
        maxWidth={600}
        accessibilityLabel="Close job details"
        contentStyle={styles.desktopDrawerSurface}>
        <JobDetailContent
          job={displayJob}
          mode="modal"
          isLoadingDetails={isLoadingDetails}
          showMatchedCvTitle={showMatchedCvTitle}
          onClose={onClose}
          onOpenTracker={onOpenTracker}
        />
      </AdaptiveModal>
    );
  }

  return (
    <Modal
      visible={visible}
      animationType={reducedMotion ? 'fade' : 'slide'}
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      <SafeAreaView style={styles.modalContainer} edges={['top', 'left', 'right']}>
        <JobDetailContent
          job={displayJob}
          mode="modal"
          isLoadingDetails={isLoadingDetails}
          showMatchedCvTitle={showMatchedCvTitle}
          onClose={onClose}
          onOpenTracker={onOpenTracker}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  desktopDrawerSurface: {
    backgroundColor: Colors.light.background,
    height: '100%',
  },
});
