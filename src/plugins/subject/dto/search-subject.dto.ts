import type { CoreTypes, CrmType } from '@craftyverse/types'

/** Maps Core search results to the public CRM subject cards and summary. */
export const transformSearchSubjectReply = (
  result: CoreTypes.subject.SearchSubjectReply,
): CrmType.subject.ListSubjectByFacultyReply => {
  const { overallSummary, pagination } = result

  const totalResourcesCount = Object.values(overallSummary.byType).reduce((total, count) => total + count, 0)
  return {
    overallSummary: {
      totalSubjectCount: overallSummary.total,
      totalResourcesCount,
      // Keep older Core responses serializable until their schema includes the aggregate.
      totalCollectionCount: overallSummary.collectionTotal ?? 0,
      totalPublishedCount: overallSummary.byProcessingStatus.ready ?? 0,
      totalReviewNeededCount: overallSummary.byProcessingStatus.pending ?? 0,
      totalProcessingCount: overallSummary.byProcessingStatus.processing ?? 0,
    },
    subjects: result.data.map(({ subject, resourceSummary, collectionCount }) => ({
      id: subject.id,
      name: subject.name,
      code: subject.code,
      timestamps: { ...subject.creationInfo },
      ...(subject.description != null ? { description: subject.description } : {}),
      totalResourceCount: { label: 'Resources', count: resourceSummary.total },
      collectionCount: { label: 'Collections', count: collectionCount },
      resourceSummary: {
        byProcessingStatus: resourceSummary.byProcessingStatus ?? {},
        lectureTypeCount: { label: 'Lectures', count: resourceSummary.byType.lecture ?? 0 },
        tutorialTypeCount: { label: 'Tutorials', count: resourceSummary.byType.tutorial ?? 0 },
        assessmentTypeCount: { label: 'Assessments', count: resourceSummary.byType.assessment ?? 0 },
        labsTypeCount: { label: 'Labs', count: resourceSummary.byType.lab ?? 0 },
        unitGuideTypeCount: { label: 'Unit guides', count: resourceSummary.byType.unit_guide ?? 0 },
        pastExamTypeCount: { label: 'Past exams', count: resourceSummary.byType.past_exam ?? 0 },
        textbookTypeCount: { label: 'Textbooks', count: resourceSummary.byType.textbook ?? 0 },
      },
      updateStatus: subject.status,
    })),
    pagination,
  }
}
